import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import {
  extractAudioCodec,
  extractHDR,
  extractQuality,
  extractSize,
  extractVideoCodec,
} from '@/utils/StreamItem';
import { useTheme } from '@/contexts/ThemeContext';
import { formatAudioTrackName } from './index';
import { getPreferredPlaybackLanguage, PLAYBACK_LANGUAGES } from '@/utils/MediaPlayer';

export interface StreamOption {
  name?: string;
  title?: string;
  description?: string;
}

interface ResolutionPickerModalProps {
  visible: boolean;
  streams: StreamOption[];
  currentStreamIndex: number;
  onSelectStream: (index: number) => void;
  onClose: () => void;
  audioTracks?: any[];
  selectedAudioTrack?: number;
  onSelectAudioTrack?: (trackId: number) => void;
}

interface ParsedStreamItem {
  originalIndex: number;
  quality: string;
  sizeLabel: string;
  sizeMb: number;
  videoCodec: string;
  audioCodec: string;
  hdr: string;
  detectedLanguages: string[];
  matchesPreferredLang: boolean;
}

const STREAM_LANG_PATTERNS: { label: string; key: string; re: RegExp }[] = [
  { label: 'Tamil', key: 'tamil', re: /\b(tamil|tam|ta)\b/i },
  { label: 'English', key: 'english', re: /\b(english|eng)\b/i },
  { label: 'Hindi', key: 'hindi', re: /\b(hindi|hin)\b/i },
  { label: 'Malayalam', key: 'malayalam', re: /\b(malayalam|mal)\b/i },
  { label: 'Telugu', key: 'telugu', re: /\b(telugu|tel)\b/i },
  { label: 'Kannada', key: 'kannada', re: /\b(kannada|kan)\b/i },
  { label: 'Korean', key: 'korean', re: /\b(korean|kor)\b/i },
  { label: 'Japanese', key: 'japanese', re: /\b(japanese|jpn)\b/i },
  { label: 'Multi-Audio', key: 'multi', re: /\b(multi[-\s]?audio|dual[-\s]?audio)\b/i },
];

const parseSizeToMb = (sizeLabel: string): number => {
  if (!sizeLabel) return Number.POSITIVE_INFINITY;
  const match = sizeLabel.match(/(\d+(?:\.\d+)?)\s*(TB|TIB|GB|GIB|MB|MIB)/i);
  if (!match) return Number.POSITIVE_INFINITY;
  const value = parseFloat(match[1]);
  const unit = match[2].toUpperCase();
  if (unit.startsWith('T')) return value * 1024 * 1024;
  if (unit.startsWith('G')) return value * 1024;
  return value;
};

const isSdQuality = (q: string): boolean =>
  ['480p', '360p', '240p', 'SD', 'DVD', 'CAM', 'TeleSync', 'HDTS'].includes(q);

export const ResolutionPickerModal: React.FC<ResolutionPickerModalProps> = ({
  visible,
  streams,
  currentStreamIndex,
  onSelectStream,
  onClose,
  audioTracks = [],
  selectedAudioTrack = -1,
  onSelectAudioTrack,
}) => {
  const { theme } = useTheme();
  const accentColor = theme.primary || '#FFB800';
  const preferredLang = getPreferredPlaybackLanguage();
  const preferredLangObj = PLAYBACK_LANGUAGES.find((l) => l.key === preferredLang);
  const [modalMode, setModalMode] = useState<'quality' | 'audio'>('quality');

  useEffect(() => {
    if (visible) {
      setModalMode(streams.length > 0 ? 'quality' : 'audio');
    }
  }, [visible, streams.length]);

  const parsedStreams = useMemo<ParsedStreamItem[]>(() => {
    const items = streams.map((stream, index) => {
      const name = stream.name || '';
      const desc = stream.title || stream.description || '';
      const combined = `${name} ${desc}`;
      const quality = extractQuality(name, desc);
      const sizeLabel = extractSize(desc) || extractSize(name);
      const detectedLanguages = STREAM_LANG_PATTERNS
        .filter((p) => p.re.test(combined))
        .map((p) => p.label);
      const matchesPreferredLang =
        detectedLanguages.some((l) => l.toLowerCase() === preferredLang) ||
        (preferredLangObj
          ? preferredLangObj.codes.some((c) => new RegExp(`\\b${c}\\b`, 'i').test(combined))
          : false);

      return {
        originalIndex: index,
        quality: quality || 'SD',
        sizeLabel,
        sizeMb: parseSizeToMb(sizeLabel),
        videoCodec: extractVideoCodec(combined),
        audioCodec: extractAudioCodec(combined),
        hdr: extractHDR(combined),
        detectedLanguages,
        matchesPreferredLang,
      };
    });

    // Prioritize streams matching preferred language, then sort by smallest MB first
    return items.sort((a, b) => {
      if (a.matchesPreferredLang !== b.matchesPreferredLang) {
        return a.matchesPreferredLang ? -1 : 1;
      }
      if (a.sizeMb !== b.sizeMb) return a.sizeMb - b.sizeMb;
      return a.originalIndex - b.originalIndex;
    });
  }, [streams, preferredLang, preferredLangObj]);

  const tabs = useMemo(() => {
    const candidates: { key: string; match: (item: ParsedStreamItem) => boolean }[] = [
      { key: '4K', match: (i) => i.quality === '2160p' || i.quality === '4K' },
      { key: '1080p', match: (i) => i.quality === '1080p' || i.quality === '1440p' },
      { key: '720p', match: (i) => i.quality === '720p' },
      { key: 'SD', match: (i) => isSdQuality(i.quality) },
      { key: 'HEVC', match: (i) => i.videoCodec === 'HEVC' },
      { key: 'AVC', match: (i) => i.videoCodec === 'AVC' },
      { key: 'AV1', match: (i) => i.videoCodec === 'AV1' },
      { key: 'HDR', match: (i) => Boolean(i.hdr) },
    ];

    return candidates
      .map((c) => ({
        key: c.key,
        count: parsedStreams.filter(c.match).length,
        match: c.match,
      }))
      .filter((c) => c.count > 0);
  }, [parsedStreams]);

  const [selectedTab, setSelectedTab] = useState<string>('');

  // Default to the tab matching the currently playing stream whenever the modal opens
  useEffect(() => {
    if (!visible || tabs.length === 0) return;
    const currentItem = parsedStreams.find((item) => item.originalIndex === currentStreamIndex);
    const matchingTab = currentItem ? tabs.find((t) => t.match(currentItem)) : undefined;
    setSelectedTab(matchingTab ? matchingTab.key : tabs[0].key);
  }, [visible, currentStreamIndex, parsedStreams, tabs]);

  const activeTabObj = tabs.find((t) => t.key === selectedTab) || tabs[0];
  const filteredStreams = useMemo(
    () => (activeTabObj ? parsedStreams.filter(activeTabObj.match) : parsedStreams),
    [parsedStreams, activeTabObj]
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      supportedOrientations={['portrait', 'landscape']}
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.backdrop}>
          <TouchableWithoutFeedback>
            <View style={styles.sheet}>
              <View style={styles.header}>
                <View style={styles.headerLeft}>
                  <MaterialIcons name="hd" size={20} color={accentColor} />
                  <Text style={styles.headerTitle}>Quality & Audio</Text>
                </View>
                <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                  <Ionicons name="close" size={20} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              {(streams.length > 0 && audioTracks.length > 0) && (
                <View style={styles.modeSwitchRow}>
                  <TouchableOpacity
                    style={[
                      styles.modeSwitchPill,
                      modalMode === 'quality' && { backgroundColor: accentColor, borderColor: accentColor },
                    ]}
                    onPress={() => setModalMode('quality')}
                    activeOpacity={0.8}
                  >
                    <MaterialIcons name="hd" size={15} color={modalMode === 'quality' ? '#000000' : '#FFFFFF'} />
                    <Text style={[styles.modeSwitchText, modalMode === 'quality' && { color: '#000000' }]}>
                      Quality ({streams.length})
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.modeSwitchPill,
                      modalMode === 'audio' && { backgroundColor: accentColor, borderColor: accentColor },
                    ]}
                    onPress={() => setModalMode('audio')}
                    activeOpacity={0.8}
                  >
                    <MaterialIcons name="multitrack-audio" size={15} color={modalMode === 'audio' ? '#000000' : '#FFFFFF'} />
                    <Text style={[styles.modeSwitchText, modalMode === 'audio' && { color: '#000000' }]}>
                      Audio Track ({audioTracks.length})
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {modalMode === 'audio' && audioTracks.length > 0 ? (
                <FlatList
                  data={audioTracks}
                  keyExtractor={(track, idx) => `audio-${track.index ?? track.id ?? idx}`}
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.listContent}
                  renderItem={({ item: track, index: idx }) => {
                    const trackId = track.index ?? track.id ?? idx;
                    const isSelected = trackId === selectedAudioTrack || track.selected;
                    const label = formatAudioTrackName(track, idx);
                    return (
                      <TouchableOpacity
                        style={[styles.row, isSelected && { backgroundColor: `${accentColor}1F`, borderColor: `${accentColor}73` }]}
                        onPress={() => {
                          onSelectAudioTrack?.(trackId);
                          onClose();
                        }}
                      >
                        <View style={styles.rowLeft}>
                          <MaterialIcons name="multitrack-audio" size={18} color={isSelected ? accentColor : '#9CA3AF'} />
                          <Text style={[styles.audioTrackText, isSelected && { color: accentColor }]}>
                            {label}
                          </Text>
                        </View>
                        {isSelected && (
                          <Ionicons name="checkmark-circle" size={18} color={accentColor} />
                        )}
                      </TouchableOpacity>
                    );
                  }}
                />
              ) : (
                <>
              {tabs.length > 0 && (
                <View style={styles.tabsWrapper}>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.tabsRow}
                  >
                    {tabs.map((tab) => {
                      const isActive = activeTabObj?.key === tab.key;
                      return (
                        <TouchableOpacity
                          key={tab.key}
                          activeOpacity={0.8}
                          onPress={() => setSelectedTab(tab.key)}
                          style={[styles.tabPill, isActive && { backgroundColor: accentColor }]}
                        >
                          <Text
                            numberOfLines={1}
                            style={[styles.tabText, isActive && styles.tabTextActive]}
                          >
                            {tab.key}
                          </Text>
                          <Text
                            numberOfLines={1}
                            style={[styles.tabCount, isActive && styles.tabCountActive]}
                          >
                            {tab.count}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              <FlatList
                data={filteredStreams}
                keyExtractor={(item) => `res-${item.originalIndex}`}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.listContent}
                renderItem={({ item }) => {
                  const isSelected = item.originalIndex === currentStreamIndex;
                  return (
                    <TouchableOpacity
                      style={[styles.row, isSelected && { backgroundColor: `${accentColor}1F`, borderColor: `${accentColor}73` }]}
                      onPress={() => {
                        onSelectStream(item.originalIndex);
                        onClose();
                      }}
                    >
                      <View style={styles.rowLeft}>
                        <View
                          style={[styles.qualityBadge, isSelected && { backgroundColor: accentColor }]}
                        >
                          <Text
                            style={[
                              styles.qualityText,
                              isSelected && styles.qualityTextSelected,
                            ]}
                          >
                            {item.quality === '2160p' ? '4K' : item.quality}
                          </Text>
                        </View>

                        {Boolean(item.videoCodec) && (
                          <View style={styles.metaChip}>
                            <Text style={styles.metaChipText}>{item.videoCodec}</Text>
                          </View>
                        )}
                        {Boolean(item.hdr) && (
                          <View style={[styles.metaChip, styles.hdrChip]}>
                            <Text style={[styles.metaChipText, styles.hdrChipText]}>
                              {item.hdr}
                            </Text>
                          </View>
                        )}
                        {Boolean(item.audioCodec) && (
                          <View style={styles.metaChip}>
                            <Text style={styles.metaChipText}>{item.audioCodec}</Text>
                          </View>
                        )}
                        {item.detectedLanguages.length > 0 ? (
                          <View
                            style={[
                              styles.metaChip,
                              item.matchesPreferredLang
                                ? { backgroundColor: 'rgba(48, 209, 88, 0.16)', borderColor: 'rgba(48, 209, 88, 0.45)' }
                                : { backgroundColor: 'rgba(255, 159, 10, 0.16)', borderColor: 'rgba(255, 159, 10, 0.45)' },
                            ]}
                          >
                            <Text
                              style={[
                                styles.metaChipText,
                                { color: item.matchesPreferredLang ? '#30D158' : '#FF9F0A' },
                              ]}
                            >
                              {item.detectedLanguages.slice(0, 2).join(' / ')}
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.rowRight}>
                        {Boolean(item.sizeLabel) && (
                          <Text style={styles.sizeText}>{item.sizeLabel}</Text>
                        )}
                        {isSelected && (
                          <Ionicons name="checkmark-circle" size={18} color={accentColor} />
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                }}
              />
                </>
              )}
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  sheet: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '80%',
    backgroundColor: '#141418',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modeSwitchRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
    paddingTop: 12,
  },
  modeSwitchPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  modeSwitchText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  audioTrackText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  sortHint: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 11,
    fontWeight: '500',
    marginLeft: 4,
  },
  closeBtn: {
    padding: 4,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  tabsWrapper: {
    height: 48,
    flexShrink: 0,
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  tabsRow: {
    paddingHorizontal: 14,
    gap: 8,
    alignItems: 'center',
    flexDirection: 'row',
  },
  tabPill: {
    height: 32,
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  tabPillActive: {
    backgroundColor: '#FFB800',
  },
  tabText: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    includeFontPadding: false,
  },
  tabTextActive: {
    color: '#000000',
    fontWeight: '700',
  },
  tabCount: {
    color: 'rgba(255, 255, 255, 0.55)',
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '600',
    includeFontPadding: false,
  },
  tabCountActive: {
    color: 'rgba(0, 0, 0, 0.75)',
  },
  listContent: {
    padding: 12,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  rowSelected: {
    backgroundColor: 'rgba(255, 184, 0, 0.12)',
    borderColor: 'rgba(255, 184, 0, 0.45)',
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  qualityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  qualityBadgeSelected: {
    backgroundColor: '#FFB800',
  },
  qualityText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  qualityTextSelected: {
    color: '#000000',
  },
  metaChip: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  metaChipText: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 11,
    fontWeight: '600',
  },
  hdrChip: {
    backgroundColor: 'rgba(83, 90, 255, 0.22)',
  },
  hdrChipText: {
    color: '#A5AAFF',
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginLeft: 8,
  },
  sizeText: {
    color: 'rgba(255, 255, 255, 0.78)',
    fontSize: 12,
    fontWeight: '600',
  },
});
