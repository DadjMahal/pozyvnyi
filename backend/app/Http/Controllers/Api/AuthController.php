<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use App\Models\Soldier;
use App\Models\User;
use App\Support\Slug;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    public function register(Request $r)
    {
        $data = $r->validate([
            'name' => 'required|string|min:2|max:40',
            'login' => 'required|string|max:120',
            'password' => 'required|string|min:8|max:100',
            'role' => 'required|in:donor,soldier',
        ]);
        abort_if(! Setting::get('registration_open', true), 403, 'Реєстрацію тимчасово закрито');
        $isEmail = str_contains($data['login'], '@');
        $field = $isEmail ? 'email' : 'phone';
        $login = $isEmail ? mb_strtolower($data['login']) : preg_replace('/[^\d+]/', '', $data['login']);
        abort_if(User::where($field, $login)->exists(), 422, 'Користувач із таким логіном уже існує');

        $user = DB::transaction(function () use ($data, $field, $login) {
            $user = User::create(['name' => $data['name'], $field => $login, 'password' => $data['password'], 'role' => $data['role'], 'onboarded_at' => now()]);
            if ($data['role'] === 'soldier') {
                Soldier::create([
                    'user_id' => $user->id, 'callsign' => $data['name'], 'slug' => Slug::make($data['name']),
                    'status' => 'draft', 'design' => Soldier::defaultDesign(),
                ]);
            }
            return $user;
        });

        return response()->json(['token' => $user->createToken('web')->plainTextToken, 'user' => $user->load('soldier')->toApi()], 201);
    }

    /**
     * Вхід або реєстрація однією формою («майже в 1 клік»).
     * Є акаунт — перевіряємо пароль; нема — створюємо і ведемо на онбординг (вибір ролі одним тапом).
     */
    public function quick(Request $r)
    {
        $data = $r->validate([
            'login' => 'required|string|max:120',
            'password' => 'required|string|max:100',
            'name' => 'nullable|string|min:2|max:40',
        ]);
        [$field, $login] = $this->normalizeLogin($data['login']);
        abort_if($login === '' || ($field === 'phone' && strlen($login) < 10), 422, 'Вкажіть e-mail або телефон');

        if ($user = User::where($field, $login)->first()) {
            abort_unless(Hash::check($data['password'], $user->password), 422, 'Невірний пароль для цього акаунта');
            abort_if($user->is_blocked, 403, 'Акаунт заблоковано');
            return ['token' => $user->createToken('web')->plainTextToken, 'user' => $user->load('soldier')->toApi(), 'created' => false];
        }

        abort_if(! Setting::get('registration_open', true), 403, 'Реєстрацію тимчасово закрито');
        abort_if(mb_strlen($data['password']) < 8, 422, 'Для нового акаунта пароль — щонайменше 8 символів');
        $name = trim($data['name'] ?? '') ?: ($field === 'email' ? ucfirst(strstr($login, '@', true)) : 'Друг');
        // роль обирається на онбордингу (onboarded_at = null)
        $user = User::create(['name' => mb_substr($name, 0, 40), $field => $login, 'password' => $data['password'], 'role' => 'donor']);
        return response()->json(['token' => $user->createToken('web')->plainTextToken, 'user' => $user->toApi(), 'created' => true], 201);
    }

    public function login(Request $r)
    {
        $data = $r->validate(['login' => 'required|string', 'password' => 'required|string']);
        $login = str_contains($data['login'], '@') ? mb_strtolower($data['login']) : preg_replace('/[^\d+]/', '', $data['login']);
        $user = User::where('email', $login)->orWhere('phone', $login)->first();
        abort_if(! $user || ! Hash::check($data['password'], $user->password), 422, 'Невірний логін або пароль');
        abort_if($user->is_blocked, 403, 'Акаунт заблоковано');
        $name = $r->input('client') === 'admin' ? 'admin' : 'web';
        abort_if($name === 'admin' && ! $user->isStaff(), 403, 'Немає доступу до адмінки');
        return ['token' => $user->createToken($name)->plainTextToken, 'user' => $user->load('soldier')->toApi()];
    }

    public function me(Request $r)
    {
        return $r->user()->load('soldier')->toApi();
    }

    public function logout(Request $r)
    {
        $r->user()->currentAccessToken()?->delete();
        return response()->noContent();
    }

    /** Добір ролі для новачків після OAuth (Google/Дія): роль + Soldier-профіль для військового */
    public function onboard(Request $r)
    {
        $user = $r->user();
        abort_unless($user, 401);
        // idempotentно: старі акаунти з роллю просто позначаємо як пройшовших
        if ($user->onboarded_at !== null) {
            return ['user' => $user->load('soldier')->toApi()];
        }
        $data = $r->validate([
            'role' => 'required|in:donor,soldier',
            'callsign' => 'nullable|string|min:2|max:40',
            'role_title' => 'nullable|string|max:80',
        ]);
        $role = $user->isStaff() ? $user->role : $data['role']; // модератора/адміна онборд не понижує

        DB::transaction(function () use ($user, $role, $data) {
            $user->forceFill(['role' => $role, 'onboarded_at' => now()])->save();
            if ($role === 'soldier' && ! $user->soldier) {
                $callsign = trim($data['callsign'] ?? '') ?: $user->name;
                Soldier::create([
                    'user_id' => $user->id, 'callsign' => $callsign, 'slug' => Slug::make($callsign),
                    'role_title' => $data['role_title'] ?? null,
                    'status' => 'draft', 'design' => Soldier::defaultDesign(),
                ]);
            }
        });
        return ['user' => $user->load('soldier')->toApi()];
    }

    /** @return array{0:string,1:string} [поле, нормалізований логін] */
    private function normalizeLogin(string $raw): array
    {
        $raw = trim($raw);
        return str_contains($raw, '@')
            ? ['email', mb_strtolower($raw)]
            : ['phone', preg_replace('/[^\d+]/', '', $raw)];
    }
}
