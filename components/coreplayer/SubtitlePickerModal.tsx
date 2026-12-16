import React, { useMemo } from 'react';
import {
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { useTheme } from '@/contexts/ThemeContext';
import type { SubtitlePosition } from './index';

export interface SubtitleTrackOption {
  id?: number;
  index?: number;
  title?: string;
  label?: string;
  name?: string;
  language?: string;
}

interface SubtitlePickerModalProps {
  visible: boolean;
  textTracks: SubtitleTrackOption[];
  selectedTrackId: number;
  onSelectTrack: (trackIndex: number) => void;
  subtitlePosition?: SubtitlePosition;
  onSelectPosition?: (position: SubtitlePosition) => void;
  subtitleDelay?: number;
  onSelectDelay?: (delayMs: number) => void;
  showPositionAndDelay?: boolean;
  onClose: () => void;
}

const POSITION_OPTIONS: SubtitlePosition[] = [0, 1, 2, 3, 4, 5];

export const SubtitlePickerModal: React.FC<SubtitlePickerModalProps> = ({
  visible,
  textTracks,
  selectedTrackId,
  onSelectTrack,
  subtitlePosition = 0,
  onSelectPosition,
  subtitleDelay = 0,
  onSelectDelay,
  showPositionAndDelay = true,
  onClose,
}) => {
  const { theme } = useTheme();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const accentColor = theme.primary || '#FFB800';

  const items = useMemo(() => {
    const safeTracks = Array.isArray(textTracks) ? textTracks : [];
    return [
      {
        trackId: -1,
        displayName: 'Off',
        langCode: '',
      },
      ...safeTracks.map((track, idx) => {
        const trackId = track.index ?? track.id ?? idx;
        const displayName =
          track.title || track.label || track.name || `Track ${idx + 1}`;
        const langCode = (track.language || '').trim().toUpperCase();
        return {
          trackId,
          displayName,
          langCode,
        };
      }),
    ];
  }, [textTracks]);

  const delaySecondsLabel = useMemo(() => {
    if (subtitleDelay === 0) return '0.0s';
    const prefix = subtitleDelay > 0 ? '+' : '';
    return `${prefix}${(subtitleDelay / 1000).toFixed(2).replace(/\.00$/, '.0')}s`;
  }, [subtitleDelay]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape']}
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={[styles.backdrop, isLandscape && styles.backdropLandscape]}>
          <TouchableWithoutFeedback>
            <View
              style={[
                styles.sheet,
                isLandscape && styles.sheetLandscape,
              ]}
            >
              <View style={styles.header}>
                <View style={styles.headerLeft}>
                  <MaterialIcons name="closed-caption" size={20} color={accentColor} />
                  <Text style={styles.headerTitle}>Subtitles</Text>
                </View>
                <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                  <Ionicons name="close" size={20} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              <FlatList
                data={items}
                keyExtractor={(item, idx) => `sub-${item.trackId}-${idx}`}
                style={styles.list}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.listContent}
                renderItem={({ item }) => {
                  const isSelected = item.trackId === selectedTrackId;
                  return (
                    <TouchableOpacity
                      activeOpacity={0.75}
                      style={[
                        styles.row,
                        isSelected && [
                          styles.rowSelected,
                          {
                            backgroundColor: `${accentColor}1A`,
                            borderColor: `${accentColor}88`,
                          },
                        ],
                      ]}
                      onPress={() => {
                        onSelectTrack(item.trackId);
                        onClose();
                      }}
                    >
                      <View style={styles.rowLeft}>
                        <View
                          style={[
                            styles.radioOuter,
                            isSelected && { borderColor: accentColor, backgroundColor: `${accentColor}22` },
                          ]}
                        >
                          {isSelected && (
                            <View style={[styles.radioInner, { backgroundColor: accentColor }]} />
                          )}
                        </View>
                        <Text
                          style={[
                            styles.trackText,
                            isSelected && { color: '#FFFFFF', fontWeight: '700' },
                          ]}
                          numberOfLines={1}
                        >
                          {item.displayName}
                        </Text>
                        {Boolean(item.langCode) && (
                          <View
                            style={[
                              styles.langChip,
                              isSelected && {
                                backgroundColor: `${accentColor}2B`,
                                borderColor: `${accentColor}66`,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.langChipText,
                                isSelected && { color: accentColor },
                              ]}
                            >
                              {item.langCode}
                            </Text>
                          </View>
                        )}
                      </View>
                      {isSelected ? (
                        <View style={[styles.activeBadge, { backgroundColor: `${accentColor}26` }]}>
                          <Ionicons name="checkmark" size={14} color={accentColor} />
                        </View>
                      ) : null}
                    </TouchableOpacity>
                  );
                }}
              />

              {showPositionAndDelay && (onSelectPosition || onSelectDelay) && (
                <View style={styles.controlsSection}>
                  {onSelectPosition && (
                    <View style={styles.controlGroup}>
                      <Text style={styles.controlLabel}>Position</Text>
                      <View style={styles.chipRow}>
                        {POSITION_OPTIONS.map((pos) => {
                          const active = subtitlePosition === pos;
                          return (
                            <TouchableOpacity
                              key={`pos-${pos}`}
                              style={[
                                styles.chip,
                                active && {
                                  backgroundColor: `${accentColor}26`,
                                  borderColor: accentColor,
                                },
                              ]}
                              onPress={() => onSelectPosition(pos)}
                            >
                              <Text
                                style={[
                                  styles.chipText,
                                  active && { color: accentColor, fontWeight: '700' },
                                ]}
                              >
                                {pos === 0 ? 'Default' : `+${pos}`}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  )}

                  {onSelectDelay && (
                    <View style={styles.controlGroup}>
                      <View style={styles.delayHeader}>
                        <Text style={styles.controlLabel}>Timing Delay</Text>
                        <Text style={[styles.delayValue, { color: accentColor }]}>
                          {delaySecondsLabel}
                        </Text>
                      </View>
                      <View style={styles.delayRow}>
                        <TouchableOpacity
                          style={styles.delayBtn}
                          onPress={() => onSelectDelay(Math.max(-10000, subtitleDelay - 250))}
                        >
                          <Text style={styles.delayBtnText}>-0.25s</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.delayBtn}
                          onPress={() => onSelectDelay(0)}
                        >
                          <Text style={styles.delayBtnText}>Reset</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.delayBtn}
                          onPress={() => onSelectDelay(Math.min(10000, subtitleDelay + 250))}
                        >
                          <Text style={styles.delayBtnText}>+0.25s</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}
                </View>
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
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  backdropLandscape: {
    paddingVertical: 12,
    paddingHorizontal: 24,
  },
  sheet: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '82%',
    backgroundColor: '#141418',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    overflow: 'hidden',
  },
  sheetLandscape: {
    maxWidth: 460,
    maxHeight: '92%',
  },
  list: {
    flexGrow: 0,
    flexShrink: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    padding: 12,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 13,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  rowSelected: {
    borderWidth: 1.25,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    marginRight: 8,
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  activeBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackText: {
    color: 'rgba(255, 255, 255, 0.88)',
    fontSize: 14,
    fontWeight: '500',
    flexShrink: 1,
  },
  langChip: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  langChipText: {
    color: 'rgba(255, 255, 255, 0.78)',
    fontSize: 11,
    fontWeight: '700',
  },
  controlsSection: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  controlGroup: {
    gap: 6,
  },
  controlLabel: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 12,
    fontWeight: '600',
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  chipText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '500',
  },
  delayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  delayValue: {
    fontSize: 12,
    fontWeight: '700',
  },
  delayRow: {
    flexDirection: 'row',
    gap: 8,
  },
  delayBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  delayBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
});
