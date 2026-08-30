import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { Circle, Svg } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp, getGreeting, Task, TaskCategory, TaskFilter } from '@/context/AppContext';

const RING_SIZE = 112;
const RING_STROKE = 9;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function IconButton({ name, onPress, colors, accessibilityLabel }: { name: keyof typeof Feather.glyphMap; onPress: () => void; colors: ReturnType<typeof useApp>['colors']; accessibilityLabel: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [styles.iconButton, { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.7 : 1 }]}
    >
      <Feather name={name} size={18} color={colors.foreground} />
    </Pressable>
  );
}

function ProgressRing({ progress, colors }: { progress: number; colors: ReturnType<typeof useApp>['colors'] }) {
  return (
    <View style={styles.ringWrap}>
      <Svg width={RING_SIZE} height={RING_SIZE}>
        <Circle cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={RING_RADIUS} stroke={colors.muted} strokeWidth={RING_STROKE} fill="none" />
        <Circle
          cx={RING_SIZE / 2}
          cy={RING_SIZE / 2}
          r={RING_RADIUS}
          stroke={colors.primary}
          strokeWidth={RING_STROKE}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={RING_CIRCUMFERENCE}
          strokeDashoffset={RING_CIRCUMFERENCE * (1 - progress)}
          transform="rotate(-90 56 56)"
        />
      </Svg>
      <View style={styles.ringCenter}>
        <Text style={[styles.ringPercent, { color: colors.foreground }]}>{Math.round(progress * 100)}%</Text>
        <Text style={[styles.ringDone, { color: colors.textSecondary }]}>done</Text>
      </View>
    </View>
  );
}

function TaskRow({ task, isRTL, colors, onToggle, onOpen, onDelete, categoryLabel, todayLabel }: {
  task: Task;
  isRTL: boolean;
  colors: ReturnType<typeof useApp>['colors'];
  onToggle: () => void;
  onOpen: () => void;
  onDelete: () => void;
  categoryLabel: string;
  todayLabel: string;
}) {
  const entrance = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(entrance, { toValue: 1, useNativeDriver: Platform.OS !== 'web', damping: 18, stiffness: 150 }).start();
  }, [entrance]);

  const categoryColor = task.category === 'health' ? colors.mint : task.category === 'work' ? colors.blue : colors.lavender;
  return (
    <Animated.View style={{ opacity: entrance, transform: [{ translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>
      <Pressable testID={`task-row-${task.id}`} onPress={onOpen} style={({ pressed }) => [styles.taskRow, isRTL && styles.taskRowRTL, { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.82 : 1, direction: 'ltr' }]}>
        <Pressable testID={`toggle-task-${task.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: task.completed }} onPress={onToggle} style={[styles.checkCircle, { borderColor: task.completed ? colors.primary : colors.border, backgroundColor: task.completed ? colors.primary : 'transparent' }]}>
          {task.completed && <Feather name="check" size={15} color={colors.primaryForeground} />}
        </Pressable>
        <View style={[styles.taskCopy, isRTL && styles.taskCopyRTL]}>
          <Text numberOfLines={2} style={[styles.taskTitle, { color: colors.foreground }, task.completed && { color: colors.textTertiary, textDecorationLine: 'line-through' }]}>{isRTL ? task.titleAr : task.title}</Text>
          <View style={[styles.taskMeta, isRTL && styles.rowReverse]}>
            <View style={[styles.categoryDot, { backgroundColor: categoryColor }]} />
            <Text style={[styles.taskCategory, { color: colors.textSecondary }]}>{categoryLabel}</Text>
            <View style={[styles.metaDivider, { backgroundColor: colors.border }]} />
            <Text style={[styles.taskCategory, { color: colors.textTertiary }]}>{task.createdAt === new Date().toISOString().slice(0, 10) ? todayLabel : task.createdAt}</Text>
          </View>
        </View>
        <Pressable testID={`delete-task-${task.id}`} accessibilityRole="button" accessibilityLabel="Delete task" hitSlop={10} onPress={onDelete} style={styles.deleteButton}>
          <Feather name="trash-2" size={16} color={colors.textTertiary} />
        </Pressable>
      </Pressable>
    </Animated.View>
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { tasks, isRTL, language, colors, t, toggleLanguage, toggleTheme, theme, addTask, updateTask, toggleTask, deleteTask, clearCompleted } = useApp();
  const [filter, setFilter] = useState<TaskFilter>('all');
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftCategory, setDraftCategory] = useState<TaskCategory>('personal');
  const [validation, setValidation] = useState('');

  const doneCount = tasks.filter((task) => task.completed).length;
  const progress = tasks.length ? doneCount / tasks.length : 0;
  const visibleTasks = useMemo(() => {
    if (filter === 'done') return tasks.filter((task) => task.completed);
    if (filter === 'today') return tasks.filter((task) => task.createdAt === new Date().toISOString().slice(0, 10));
    return tasks;
  }, [filter, tasks]);

  const dateLabel = new Intl.DateTimeFormat(language === 'ar' ? 'ar-EG' : 'en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());

  const categoryLabel = (category: TaskCategory) => t(category);
  const openNewTask = () => {
    setEditingTask(null);
    setDraftTitle('');
    setDraftCategory('personal');
    setValidation('');
    setComposerOpen(true);
    Haptics.selectionAsync();
  };
  const openEditTask = (task: Task) => {
    setEditingTask(task);
    setDraftTitle(isRTL ? task.titleAr : task.title);
    setDraftCategory(task.category);
    setValidation('');
    setComposerOpen(true);
  };
  const closeComposer = () => setComposerOpen(false);
  const saveDraft = () => {
    const title = draftTitle.trim();
    if (!title) {
      setValidation(t('required'));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    if (editingTask) updateTask(editingTask.id, title, draftCategory);
    else addTask(title, draftCategory);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    closeComposer();
  };
  const removeTask = (task: Task) => {
    deleteTask(task.id);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top, direction: isRTL ? 'rtl' : 'ltr' }]}>
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
      <View style={[styles.header, isRTL && styles.rowReverse]}>
        <View style={styles.brandMark}><Feather name="check" size={16} color={colors.primaryForeground} /></View>
        <Text style={[styles.brand, { color: colors.foreground }]}>مهامي</Text>
        <View style={styles.headerSpacer} />
        <IconButton name={theme === 'light' ? 'moon' : 'sun'} colors={colors} onPress={toggleTheme} accessibilityLabel={theme === 'light' ? 'Use dark mode' : 'Use light mode'} />
        <Pressable accessibilityRole="button" accessibilityLabel="Change language" onPress={toggleLanguage} style={({ pressed }) => [styles.languageButton, { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.7 : 1 }]}>
          <Text style={[styles.languageText, { color: colors.foreground }]}>{t('language')}</Text>
        </Pressable>
      </View>

      <FlatList
        data={visibleTasks}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        scrollEnabled={visibleTasks.length > 0}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 112 }]}
        ListHeaderComponent={
          <>
            <View style={[styles.intro, isRTL && styles.alignRight]}>
              <Text style={[styles.date, { color: colors.textSecondary }]}>{dateLabel}</Text>
              <Text style={[styles.greeting, { color: colors.foreground }]}>{getGreeting(language)}.</Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{t('subtitle')}</Text>
            </View>
            <View style={[styles.progressCard, { backgroundColor: colors.card, borderColor: colors.border }, isRTL && styles.rowReverse]}>
              <View style={[styles.progressCopy, isRTL && styles.alignRight]}>
                <View style={[styles.offlineBadge, { backgroundColor: colors.mint }, isRTL && styles.rowReverse]}>
                  <View style={[styles.offlineDot, { backgroundColor: colors.success }]} />
                  <Text style={[styles.offlineText, { color: colors.accentForeground }]}>{t('offline')}</Text>
                </View>
                <Text style={[styles.progressLabel, { color: colors.textSecondary }]}>{t('focusToday')}</Text>
                <Text style={[styles.progressNumber, { color: colors.foreground }]}>{doneCount} <Text style={[styles.progressUnit, { color: colors.textSecondary }]}>{t('completed')}</Text></Text>
                <Text style={[styles.progressSmall, { color: colors.textTertiary }]}>{tasks.length} {t('tasks')}</Text>
              </View>
              <ProgressRing progress={progress} colors={colors} />
            </View>
            <View style={[styles.sectionHeader, isRTL && styles.rowReverse]}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{t('tasks')}</Text>
              {doneCount > 0 && <Pressable testID="clear-completed" onPress={clearCompleted}><Text style={[styles.clearText, { color: colors.primary }]}>{t('clearDone')}</Text></Pressable>}
            </View>
            <View style={[styles.filters, isRTL && styles.rowReverse]}>
              {(['all', 'today', 'done'] as TaskFilter[]).map((item) => (
                <Pressable key={item} testID={`filter-${item}`} onPress={() => { setFilter(item); Haptics.selectionAsync(); }} style={[styles.filterChip, { backgroundColor: filter === item ? colors.primary : colors.card, borderColor: filter === item ? colors.primary : colors.border }]}>
                  <Text style={[styles.filterText, { color: filter === item ? colors.primaryForeground : colors.textSecondary }]}>{t(item)}</Text>
                </Pressable>
              ))}
            </View>
          </>
        }
        renderItem={({ item }) => <TaskRow task={item} isRTL={isRTL} colors={colors} categoryLabel={categoryLabel(item.category)} todayLabel={t('todayLabel')} onToggle={() => { toggleTask(item.id); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }} onOpen={() => openEditTask(item)} onDelete={() => removeTask(item)} />}
        ItemSeparatorComponent={() => <View style={styles.rowGap} />}
        ListEmptyComponent={<View style={[styles.empty, { backgroundColor: colors.surface, borderColor: colors.border }]}><View style={[styles.emptyIcon, { backgroundColor: colors.mint }]}><Feather name={filter === 'done' ? 'check-circle' : 'sun'} size={23} color={colors.accentForeground} /></View><Text style={[styles.emptyTitle, { color: colors.foreground }]}>{filter === 'done' ? t('emptyDoneTitle') : t('emptyTitle')}</Text><Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>{filter === 'done' ? t('emptyDoneSubtitle') : t('emptySubtitle')}</Text></View>}
      />

      <Pressable testID="add-task" accessibilityRole="button" accessibilityLabel={t('addTask')} onPress={openNewTask} style={({ pressed }) => [styles.fab, { backgroundColor: colors.primary, bottom: insets.bottom + 22, transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
        <Feather name="plus" size={21} color={colors.primaryForeground} />
        <Text style={[styles.fabText, { color: colors.primaryForeground }]}>{t('addTask')}</Text>
      </Pressable>

      <Modal visible={composerOpen} transparent animationType="slide" onRequestClose={closeComposer}>
        <KeyboardAvoidingView style={styles.modalRoot} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <Pressable style={styles.modalBackdrop} onPress={closeComposer} />
          <View style={[styles.sheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 18 }]}>
            <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
            <View style={[styles.sheetHeader, isRTL && styles.rowReverse]}>
              <View style={isRTL && styles.alignRight}><Text style={[styles.sheetTitle, { color: colors.foreground }]}>{editingTask ? t('editTask') : t('addNewTask')}</Text><Text style={[styles.sheetSubtitle, { color: colors.textSecondary }]}>{t('taskName')}</Text></View>
              <Pressable testID="close-composer" onPress={closeComposer} style={[styles.closeButton, { backgroundColor: colors.surface }]}><Feather name="x" size={19} color={colors.textSecondary} /></Pressable>
            </View>
            <TextInput testID="task-input" autoFocus={composerOpen} value={draftTitle} onChangeText={(text) => { setDraftTitle(text); setValidation(''); }} placeholder={t('taskPlaceholder')} placeholderTextColor={colors.textTertiary} selectionColor={colors.primary} style={[styles.input, { backgroundColor: colors.input, borderColor: validation ? colors.destructive : colors.border, color: colors.foreground, textAlign: isRTL ? 'right' : 'left' }]} />
            {validation ? <Text style={[styles.validation, { color: colors.destructive, textAlign: isRTL ? 'right' : 'left' }]}>{validation}</Text> : null}
            <Text style={[styles.categoryHeading, { color: colors.textSecondary, textAlign: isRTL ? 'right' : 'left' }]}>{t('category')}</Text>
            <View style={[styles.categoryOptions, isRTL && styles.rowReverse]}>
              {(['personal', 'work', 'health'] as TaskCategory[]).map((category) => (
                <Pressable key={category} testID={`category-${category}`} onPress={() => setDraftCategory(category)} style={[styles.categoryOption, { backgroundColor: draftCategory === category ? colors.primary : colors.surface, borderColor: draftCategory === category ? colors.primary : colors.border }]}><View style={[styles.categoryOptionDot, { backgroundColor: category === 'health' ? colors.success : category === 'work' ? colors.blue : colors.lavender }]} /><Text style={[styles.categoryOptionText, { color: draftCategory === category ? colors.primaryForeground : colors.textSecondary }]}>{t(category)}</Text></Pressable>
              ))}
            </View>
            <Pressable testID="save-task" onPress={saveDraft} style={({ pressed }) => [styles.saveButton, { backgroundColor: colors.primary, opacity: pressed ? 0.82 : 1 }]}><Text style={[styles.saveText, { color: colors.primaryForeground }]}>{editingTask ? t('update') : t('save')}</Text><Feather name={isRTL ? 'arrow-left' : 'arrow-right'} size={18} color={colors.primaryForeground} /></Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { height: 58, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 22, gap: 9 },
  rowReverse: { flexDirection: 'row-reverse' },
  brandMark: { width: 29, height: 29, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  brand: { fontSize: 13, fontWeight: '700', letterSpacing: 2.4 },
  headerSpacer: { flex: 1 },
  iconButton: { width: 38, height: 38, borderRadius: 13, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  languageButton: { height: 38, paddingHorizontal: 12, borderRadius: 13, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  languageText: { fontSize: 12, fontWeight: '600' },
  content: { paddingHorizontal: 22, paddingTop: 18 },
  intro: { marginBottom: 22 },
  alignRight: { alignItems: 'flex-end' },
  date: { fontSize: 13, fontWeight: '500', marginBottom: 6 },
  greeting: { fontSize: 30, fontWeight: '700', letterSpacing: -0.7, marginBottom: 5 },
  subtitle: { fontSize: 15, lineHeight: 22 },
  progressCard: { minHeight: 164, borderRadius: 24, borderWidth: 1, padding: 20, alignItems: 'center', marginBottom: 27, elevation: 2 },
  progressCopy: { flex: 1, alignSelf: 'stretch', justifyContent: 'center' },
  offlineBadge: { alignSelf: 'flex-start', borderRadius: 9, paddingHorizontal: 9, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 14 },
  offlineDot: { width: 6, height: 6, borderRadius: 3 },
  offlineText: { fontSize: 10, fontWeight: '600' },
  progressLabel: { fontSize: 12, marginBottom: 2 },
  progressNumber: { fontSize: 28, fontWeight: '700', letterSpacing: -0.6 },
  progressUnit: { fontSize: 12, fontWeight: '500', letterSpacing: 0 },
  progressSmall: { fontSize: 12, marginTop: 2 },
  ringWrap: { width: RING_SIZE, height: RING_SIZE, alignItems: 'center', justifyContent: 'center' },
  ringCenter: { position: 'absolute', alignItems: 'center' },
  ringPercent: { fontSize: 22, fontWeight: '700', letterSpacing: -0.5 },
  ringDone: { fontSize: 10, marginTop: -1 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 13 },
  sectionTitle: { fontSize: 20, fontWeight: '700' },
  clearText: { fontSize: 12, fontWeight: '600' },
  filters: { flexDirection: 'row', gap: 8, marginBottom: 17 },
  filterChip: { paddingHorizontal: 16, height: 36, borderRadius: 12, borderWidth: 1, justifyContent: 'center' },
  filterText: { fontSize: 12, fontWeight: '600' },
  taskRow: { minHeight: 78, borderRadius: 19, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 13, flexDirection: 'row', alignItems: 'center', gap: 12 },
  taskRowRTL: { flexDirection: 'row-reverse' },
  checkCircle: { width: 27, height: 27, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  taskCopy: { flex: 1, gap: 7 },
  taskCopyRTL: { alignItems: 'flex-end' },
  taskTitle: { fontSize: 15, fontWeight: '600', lineHeight: 20 },
  taskMeta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  categoryDot: { width: 7, height: 7, borderRadius: 4 },
  taskCategory: { fontSize: 11, fontWeight: '500' },
  metaDivider: { width: 3, height: 3, borderRadius: 2, marginHorizontal: 2 },
  deleteButton: { padding: 5 },
  rowGap: { height: 9 },
  empty: { minHeight: 210, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, marginTop: 3 },
  emptyIcon: { width: 51, height: 51, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  emptyTitle: { fontSize: 17, fontWeight: '700', marginBottom: 6 },
  emptySubtitle: { fontSize: 13, lineHeight: 20, textAlign: 'center' },
  fab: { position: 'absolute', alignSelf: 'center', height: 58, paddingHorizontal: 22, borderRadius: 20, flexDirection: 'row', gap: 8, alignItems: 'center', elevation: 8 },
  fabText: { fontSize: 14, fontWeight: '700' },
  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  modalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(10, 20, 17, 0.42)' },
  sheet: { borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 22, paddingTop: 10 },
  sheetHandle: { width: 39, height: 4, borderRadius: 3, alignSelf: 'center', marginBottom: 21 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 21 },
  sheetTitle: { fontSize: 23, fontWeight: '700', marginBottom: 5 },
  sheetSubtitle: { fontSize: 13 },
  closeButton: { width: 35, height: 35, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  input: { height: 55, borderRadius: 16, borderWidth: 1, paddingHorizontal: 16, fontSize: 15, marginBottom: 7 },
  validation: { fontSize: 12, marginBottom: 9 },
  categoryHeading: { fontSize: 12, fontWeight: '600', marginTop: 10, marginBottom: 10 },
  categoryOptions: { flexDirection: 'row', gap: 8, marginBottom: 24 },
  categoryOption: { flex: 1, minHeight: 43, borderRadius: 13, borderWidth: 1, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 5, paddingHorizontal: 5 },
  categoryOptionDot: { width: 7, height: 7, borderRadius: 4 },
  categoryOptionText: { fontSize: 11, fontWeight: '600' },
  saveButton: { height: 56, borderRadius: 17, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 10 },
  saveText: { fontSize: 15, fontWeight: '700' },
});
