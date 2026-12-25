import { Platform, UIManager } from "react-native";
import { getOriginalPlatform } from "./platform";
import { StorageKeys, storageService } from "./StorageService";

export const isVLCPlayerSupported = (): boolean => {
    if (Platform.OS !== 'android') return false;
    try {
        if (!UIManager) return false;
        return Boolean(
            UIManager.getViewManagerConfig?.('VLCPlayerView') ||
            (UIManager as any)?.hasViewManagerConfig?.('VLCPlayerView')
        );
    } catch {
        return false;
    }
};

export const isKSPlayerSupported = (): boolean => {
    if (Platform.OS !== 'ios') return false;
    try {
        if (!UIManager) return false;
        return Boolean(
            UIManager.getViewManagerConfig?.('KSPlayerView') ||
            (UIManager as any)?.hasViewManagerConfig?.('KSPlayerView')
        );
    } catch {
        return false;
    }
};

export const PLAYBACK_LANGUAGES = [
    { key: 'tamil', label: 'Tamil', codes: ['ta', 'tam', 'tamil'] },
    { key: 'english', label: 'English', codes: ['en', 'eng', 'english'] },
    { key: 'hindi', label: 'Hindi', codes: ['hi', 'hin', 'hindi'] },
    { key: 'malayalam', label: 'Malayalam', codes: ['ml', 'mal', 'malayalam'] },
    { key: 'telugu', label: 'Telugu', codes: ['te', 'tel', 'telugu'] },
    { key: 'kannada', label: 'Kannada', codes: ['kn', 'kan', 'kannada'] },
] as const;

export const PLAYBACK_QUALITIES = [
    { key: 'lowest', label: 'Lowest (Data Saver)' },
    { key: '480p', label: '480p / SD' },
    { key: '720p', label: '720p HD' },
    { key: '1080p', label: '1080p Full HD' },
    { key: '4K', label: '4K UHD' },
] as const;

export function getPreferredPlaybackLanguage(): string {
    return (storageService.getItem(StorageKeys.PLAYBACK_PREFERRED_LANGUAGE_KEY) || 'tamil').toLowerCase();
}

export function setPreferredPlaybackLanguage(lang: string): void {
    storageService.setItem(StorageKeys.PLAYBACK_PREFERRED_LANGUAGE_KEY, lang.toLowerCase());
}

export function getPreferredPlaybackQuality(): string {
    return storageService.getItem(StorageKeys.PLAYBACK_PREFERRED_QUALITY_KEY) || 'lowest';
}

export function setPreferredPlaybackQuality(quality: string): void {
    storageService.setItem(StorageKeys.PLAYBACK_PREFERRED_QUALITY_KEY, quality);
}

const parseStreamSizeMb = (text: string): number => {
    const m = text.match(/(\d+(?:\.\d+)?)\s*(TB|TIB|GB|GIB|MB|MIB)/i);
    if (!m) return Number.POSITIVE_INFINITY;
    const v = parseFloat(m[1]);
    const u = m[2].toUpperCase();
    if (u.startsWith('T')) return v * 1024 * 1024;
    if (u.startsWith('G')) return v * 1024;
    return v;
};

const getQualityRank = (text: string): number => {
    if (/\b(2160p|4K|UHD)\b/i.test(text)) return 4;
    if (/\b(1080p|1440p|FHD)\b/i.test(text)) return 3;
    if (/\b720p\b/i.test(text)) return 2;
    return 1; // 480p / SD / CAM / unknown
};

export function pickPreferredStreamIndex(
    streams: Array<{ name?: string | null; title?: string | null; description?: string | null }>,
    preferredLang: string = getPreferredPlaybackLanguage(),
    preferredQuality: string = getPreferredPlaybackQuality()
): number {
    if (!streams || streams.length === 0) return 0;

    const langObj = PLAYBACK_LANGUAGES.find((l) => l.key === preferredLang.toLowerCase());
    const langKeywords = langObj ? [langObj.key, ...langObj.codes] : [preferredLang.toLowerCase()];

    const annotated = streams.map((s, idx) => {
        const text = `${s.name || ''} ${s.title || ''} ${s.description || ''}`;
        const lower = text.toLowerCase();
        const hasPreferredLang = langKeywords.some((kw) => new RegExp(`\\b${kw}\\b`, 'i').test(lower) || lower.includes(langObj?.key || preferredLang.toLowerCase()));
        return {
            idx,
            hasPreferredLang,
            rank: getQualityRank(text),
            sizeMb: parseStreamSizeMb(text),
            text,
        };
    });

    const langMatches = annotated.filter((a) => a.hasPreferredLang);
    const pool = langMatches.length > 0 ? langMatches : annotated;

    if (preferredQuality === 'lowest') {
        const sorted = [...pool].sort((a, b) => {
            if (a.rank !== b.rank) return a.rank - b.rank;
            if (a.sizeMb !== b.sizeMb) return a.sizeMb - b.sizeMb;
            return a.idx - b.idx;
        });
        return sorted[0].idx;
    }

    const targetRank =
        preferredQuality === '4K' ? 4 :
        preferredQuality === '1080p' ? 3 :
        preferredQuality === '720p' ? 2 : 1;

    const sorted = [...pool].sort((a, b) => {
        const diffA = Math.abs(a.rank - targetRank);
        const diffB = Math.abs(b.rank - targetRank);
        if (diffA !== diffB) return diffA - diffB;
        if (a.sizeMb !== b.sizeMb) return a.sizeMb - b.sizeMb;
        return a.idx - b.idx;
    });
    return sorted[0].idx;
}

export enum Players {
    Default = 'Default',
    External = 'External',
    VLC = 'VLC',
    MXPlayer = 'MXPlayer',
    Infuse = 'Infuse',
    VidHub = 'VidHub',
    Outplayer = 'Outplayer'
}

export const getPlatformSpecificPlayers = () => {
    if (getOriginalPlatform() === 'android') {
        return [
            { name: Players.Default, scheme: 'STREAMURL', encodeUrl: false },
            { name: Players.VLC, scheme: 'vlc://STREAMURL', encodeUrl: false },
            { name: Players.MXPlayer, scheme: 'intent:STREAMURL#Intent;action=android.intent.action.VIEW;type=video/*;package=com.mxtech.videoplayer.ad;end', encodeUrl: false },
            { name: Players.External, scheme: 'STREAMURL', encodeUrl: false },
        ];
    } else if (getOriginalPlatform() === 'ios') {
        return [
            { name: Players.Default, scheme: 'STREAMURL', encodeUrl: false },
            { name: Players.External, scheme: 'STREAMURL', encodeUrl: false },
            { name: Players.VLC, scheme: 'vlc://STREAMURL', encodeUrl: false },
            { name: Players.Infuse, scheme: 'infuse://x-callback-url/play?url=STREAMURL', encodeUrl: true },
            { name: Players.VidHub, scheme: 'open-vidhub://x-callback-url/open?url=STREAMURL', encodeUrl: true },
            { name: Players.Outplayer, scheme: 'outplayer://STREAMURL', encodeUrl: false },
        ];
    } else if (getOriginalPlatform() === 'web') {
        return [
            { name: Players.Default, scheme: 'STREAMURL', encodeUrl: false },
            { name: Players.External, scheme: 'STREAMURL', encodeUrl: false }
        ];
    } else if (getOriginalPlatform() === 'windows') {
        return [
            { name: Players.Default, scheme: 'STREAMURL', encodeUrl: false },
            { name: Players.External, scheme: 'STREAMURL', encodeUrl: false },
        ];
    } else if (getOriginalPlatform() === 'macos') {
        return [
            { name: Players.Default, scheme: 'STREAMURL', encodeUrl: false },
            { name: Players.External, scheme: 'STREAMURL', encodeUrl: false },
            { name: Players.VLC, scheme: 'vlc://STREAMURL', encodeUrl: false },
            { name: Players.Infuse, scheme: 'infuse://x-callback-url/play?url=STREAMURL', encodeUrl: true },
            { name: Players.VidHub, scheme: 'open-vidhub://x-callback-url/open?url=STREAMURL', encodeUrl: true },
        ];
    }
    return [];
};
