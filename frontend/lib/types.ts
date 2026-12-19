export type Net = 'ig' | 'tt' | 'x' | 'fb';
export type ThemeId = 'olive' | 'night' | 'desert' | 'navy' | 'ash' | 'snow' | 'woodland' | 'steel';
export type BgId = 'plain' | 'grid' | 'camo' | 'multicam' | 'pixel' | 'stripes' | 'topo' | 'glow' | 'radar' | 'hex' | 'tac' | 'chevron' | 'sonar' | 'waves';
export type FontId = 'modern' | 'stencil' | 'tech' | 'serif' | 'field';
export type ShapeId = 'square' | 'round' | 'chamfer';
export type BlockId = 'trust' | 'socials' | 'fun' | 'goals' | 'stream' | 'links' | 'supporters' | 'feed' | 'reports' | 'ig' | 'x';

export interface Design {
  theme: ThemeId; accent: string; bg: BgId; font: FontId; shape: ShapeId;
  blocks: { id: BlockId; on: boolean }[];
}
export interface FunItem { id: number; emoji: string; title: string; price: number; jarId?: number | null }
export interface Goal {
  id: number; title: string; description?: string | null; target: number; raised: number;
  urgent: boolean; closed: boolean; closedAt?: string | null; jarId?: number | null;
}
export interface LinkItem { id: number; emoji?: string | null; title: string; url: string }
export interface PostMedia { url: string; type: 'photo' | 'video' }
export interface Post {
  id: number; body: string; mediaType?: 'photo' | 'video' | null; mediaUrl?: string | null;
  media?: PostMedia[];
  likes: number; liked: boolean; createdAt: string;
  reposted?: boolean; saved?: boolean; commentsCount?: number; repostsCount?: number; sharesCount?: number; mine?: boolean; edited?: boolean; editedAt?: string | null; latestComments?: Comment[];
}
export interface SocialItem {
  id: number; network: Net; type: 'reel' | 'photo' | 'tweet'; caption?: string | null;
  coverUrl?: string | null; permalink?: string | null; embedUrl?: string | null; metric: number;
  duration?: number | null; publishedAt?: string | null; pinned: boolean; hidden: boolean; commentsCount?: number;
}
export interface Report {
  id: number; title: string; body: string; goalId?: number | null; raised: number; spent: number;
  status: string; confirmations: number; confirmed: boolean; receipts: number;
  photos: { id: number; url: string }[]; publishedAt: string;
}
export type TrustParts = Record<'v' | 'ref' | 'r' | 's' | 'c' | 'so', number>;
export interface StreamAnn { title: string; at: string; platform: 'tiktok' | 'twitch' | 'youtube' | 'instagram' | 'other'; url?: string | null }
export interface Soldier {
  platformFollowers: number;
  sponsor?: { slug: string; callsign: string } | null;
  postsCount?: number;
  followingCount?: number;                // стеження на ПОЗИВНОМУ (не соцмережі)
  following?: boolean;                      // поточний користувач стежить
  stream?: StreamAnn | null;                // анонс стріму
  id: number; slug: string; callsign: string; roleTitle?: string | null; unit?: string | null;
  front?: string | null; bio?: string | null; status: string; since?: string | null;
  avatarUrl?: string | null; backdropUrl?: string | null; coverUrl?: string | null; shareUrl?: string | null;
  trust: { score: number; parts: TrustParts; reports: number; confirmations: number };
  followers: Record<Net, number>; design: Design; links: LinkItem[]; fun: FunItem[]; goals: Goal[];
  posts: Post[]; social: SocialItem[]; reports: Report[]; supporters: { name: string; label: string; at?: string | null }[];
  donate: { enabled: boolean; tracking: string };
}
export interface Jar { id: number; title: string; sendId: string; url: string; balance: number; goal?: number | null; primary: boolean; tracked: boolean; lastSyncedAt?: string | null }
export interface MonoConnection { driver: 'personal' | 'public' | 'corporate'; webhookStatus: string; lastEventAt?: string | null; lastError?: string | null; jars: Jar[] }
export interface SocialAccount { network: Net; handle?: string | null; followers: number; autoImport: boolean; lastSyncedAt?: string | null }
export interface Me extends Soldier {
  verification: { status: string; reviewNote?: string | null; createdAt: string } | null;
  monobank: MonoConnection | null; socialAccounts: SocialAccount[]; jars: Jar[]; refCode?: string | null;
}
export interface SoldierCard {
  slug: string; callsign: string; roleTitle?: string | null; front?: string | null; status: string;
  avatarUrl?: string | null;
  trust: number; accent: string; theme: ThemeId; followers: Record<Net, number>; networks: Net[];
  reportsCount: number; goal: Goal | null;
}
export interface Intent {
  code: string; status: 'created' | 'opened' | 'matched' | 'expired'; label: string;
  expectedAmount: number; suggestedAmount: number; comment: string; jarUrl: string;
  expiresAt: string; matchedAt?: string | null; amount?: number | null;
}
export interface User {
  id: number; name: string; role: 'donor' | 'soldier' | 'moderator' | 'admin'; email?: string | null; phone?: string | null;
  needsRole?: boolean; // новачок після OAuth ще не обрав роль
  slug?: string | null; bio?: string | null; isPublic?: boolean; avatarUrl?: string | null;
  soldier?: { id: number; slug: string; callsign: string; status: string; roleTitle?: string | null; front?: string | null } | null;
}
export interface ChatMsg { id: number; mine: boolean; body: string; read?: boolean; createdAt: string; state?: 'sending' | 'failed'; error?: string }
export interface ChatThread { id: number; title: string; slug?: string | null; avatarUrl?: string | null; last?: string | null; lastMine?: boolean; at?: string | null; unread: number }
/** Живий драфт співрозмовника: що він зараз набирає, стирає чи вже стер */
export interface PeerDraft { text: string; state: 'idle' | 'typing' | 'erasing' | 'paused' | 'erased' }


// ---- стрічка і донатери (v4) ----
export interface Who { slug: string | null; callsign: string; avatarUrl?: string | null }
export type FeedItem =
  | { kind: 'post'; at: string; soldier: Who; post: Post; repostedBy?: Who }
  | { kind: 'social'; at: string; soldier: Who; item: SocialItem };
export interface DonorPublic { slug: string; name: string; bio?: string | null; avatarUrl?: string | null; since?: string | null; role: string; followingCount: number; soldier?: { slug: string; callsign: string } | null }

// ---- коментарі ----
export interface Comment { id: number; body: string; createdAt: string; mine: boolean; author: { name: string; slug: string | null; avatarUrl: string | null } }
