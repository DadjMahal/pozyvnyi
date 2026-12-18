export type Net = 'ig' | 'tt' | 'x' | 'fb';
export type ThemeId = 'olive' | 'night' | 'desert' | 'navy' | 'ash' | 'snow';
export type BgId = 'plain' | 'grid' | 'camo' | 'stripes' | 'topo' | 'glow';
export type FontId = 'modern' | 'stencil' | 'tech' | 'serif';
export type ShapeId = 'square' | 'round' | 'chamfer';
export type BlockId = 'trust' | 'socials' | 'fun' | 'goals' | 'reels' | 'links' | 'supporters' | 'feed' | 'reports' | 'ig' | 'x';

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
export interface Post { id: number; body: string; media: PostMedia[]; likes: number; liked: boolean; createdAt: string }
export interface SocialItem {
  id: number; network: Net; type: 'reel' | 'photo' | 'tweet'; caption?: string | null;
  coverUrl?: string | null; permalink?: string | null; embedUrl?: string | null; metric: number;
  duration?: number | null; publishedAt?: string | null; pinned: boolean; hidden: boolean;
}
export interface Report {
  id: number; title: string; body: string; goalId?: number | null; raised: number; spent: number;
  status: string; confirmations: number; confirmed: boolean; receipts: number;
  photos: { id: number; url: string }[]; publishedAt: string;
}
export type TrustParts = Record<'v' | 'r' | 's' | 'c' | 'so', number>;
export interface Soldier {
  id: number; slug: string; callsign: string; roleTitle?: string | null; unit?: string | null;
  front?: string | null; bio?: string | null; status: string; since?: string | null;
  avatarUrl?: string | null; backdropUrl?: string | null; coverUrl?: string | null; shareUrl?: string | null;
  trust: { score: number; parts: TrustParts; reports: number; confirmations: number };
  followers: Record<Net, number>; design: Design; links: LinkItem[]; fun: FunItem[]; goals: Goal[];
  posts: Post[]; social: SocialItem[]; reports: Report[]; supporters: { name: string; label: string }[];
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
  needsRole?: boolean; // роль ще не обрана (новий акаунт)
  soldier?: { id: number; slug: string; callsign: string; status: string; roleTitle?: string | null; front?: string | null; avatarUrl?: string | null } | null;
}

// ---- чат ----
export type Presence = 'here' | 'online' | 'offline';
export interface ChatMsg { id: number; mine: boolean; body: string; createdAt: string; pending?: boolean; failed?: boolean; clientId?: string; error?: string }
export interface ChatPeer { name: string; slug?: string | null; avatar?: string | null; presence: Presence }
export interface ChatThreadItem { id: number; peer: ChatPeer; last: { body: string; mine: boolean } | null; at?: string | null; unread: number }
