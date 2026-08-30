import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import colors, { AppColors } from '@/constants/colors';

export type Language = 'ar' | 'en';
export type ThemeMode = 'light' | 'dark';
export type TaskCategory = 'personal' | 'work' | 'health';
export type TaskFilter = 'all' | 'today' | 'done';

export type Task = {
  id: string;
  title: string;
  titleAr: string;
  category: TaskCategory;
  completed: boolean;
  createdAt: string;
};

type AppContextValue = {
  tasks: Task[];
  language: Language;
  theme: ThemeMode;
  hydrated: boolean;
  isRTL: boolean;
  colors: AppColors;
  toggleLanguage: () => void;
  toggleTheme: () => void;
  addTask: (title: string, category: TaskCategory) => void;
  updateTask: (id: string, title: string, category: TaskCategory) => void;
  toggleTask: (id: string) => void;
  deleteTask: (id: string) => void;
  clearCompleted: () => void;
  t: (key: keyof typeof dictionary.en) => string;
};

const STORAGE_KEY = 'focus-tasks-state-v1';

const dictionary = {
  en: {
    hello: 'Good morning',
    helloAfternoon: 'Good afternoon',
    helloEvening: 'Good evening',
    subtitle: 'A little progress every day.',
    focusToday: 'Your focus today',
    completed: 'completed',
    tasks: 'tasks',
    all: 'All',
    today: 'Today',
    done: 'Done',
    addTask: 'Add task',
    addNewTask: 'New task',
    editTask: 'Edit task',
    taskName: 'What needs to be done?',
    taskPlaceholder: 'e.g. Plan the week ahead',
    category: 'Category',
    personal: 'Personal',
    work: 'Work',
    health: 'Health',
    cancel: 'Cancel',
    save: 'Save task',
    update: 'Update task',
    emptyTitle: 'Nothing here yet',
    emptySubtitle: 'Add a small task and make today count.',
    emptyDoneTitle: 'No completed tasks',
    emptyDoneSubtitle: 'Finished tasks will show up here.',
    delete: 'Delete',
    deleteTask: 'Delete task?',
    deleteTaskMessage: 'This task will be removed from your list.',
    keep: 'Keep it',
    clearDone: 'Clear completed',
    required: 'Give your task a name first.',
    language: 'العربية',
    todayLabel: 'Today',
    offline: 'Saved offline',
  },
  ar: {
    hello: 'صباح الخير',
    helloAfternoon: 'مساء الخير',
    helloEvening: 'مساء النور',
    subtitle: 'إنجاز صغير كل يوم يصنع فرقاً.',
    focusToday: 'تركيزك اليوم',
    completed: 'مكتملة',
    tasks: 'مهام',
    all: 'الكل',
    today: 'اليوم',
    done: 'تمت',
    addTask: 'إضافة مهمة',
    addNewTask: 'مهمة جديدة',
    editTask: 'تعديل المهمة',
    taskName: 'ما الذي تريد إنجازه؟',
    taskPlaceholder: 'مثال: خطط لأسبوعك القادم',
    category: 'التصنيف',
    personal: 'شخصية',
    work: 'عمل',
    health: 'صحة',
    cancel: 'إلغاء',
    save: 'حفظ المهمة',
    update: 'تحديث المهمة',
    emptyTitle: 'لا توجد مهام هنا',
    emptySubtitle: 'أضف مهمة صغيرة واجعل يومك أكثر إنتاجية.',
    emptyDoneTitle: 'لا توجد مهام مكتملة',
    emptyDoneSubtitle: 'ستظهر مهامك المنجزة هنا.',
    delete: 'حذف',
    deleteTask: 'حذف المهمة؟',
    deleteTaskMessage: 'سيتم حذف هذه المهمة من قائمتك.',
    keep: 'الاحتفاظ بها',
    clearDone: 'مسح المكتملة',
    required: 'اكتب اسم المهمة أولاً.',
    language: 'English',
    todayLabel: 'اليوم',
    offline: 'محفوظة بدون إنترنت',
  },
} as const;

const todayKey = () => new Date().toISOString().slice(0, 10);

const initialTasks: Task[] = [];

const makeId = () => Date.now().toString() + Math.random().toString(36).slice(2, 9);

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [language, setLanguage] = useState<Language>('ar');
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((stored) => {
      if (stored) {
        try {
          const parsed = JSON.parse(stored) as { tasks?: Task[]; language?: Language; theme?: ThemeMode };
          if (parsed.tasks) setTasks(parsed.tasks.filter((task) => !task.id.startsWith('welcome-')));
          if (parsed.language === 'ar' || parsed.language === 'en') setLanguage(parsed.language);
          if (parsed.theme === 'light' || parsed.theme === 'dark') setTheme(parsed.theme);
        } catch {
          // Keep the starter state when local data is not readable.
        }
      }
      setHydrated(true);
    });
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ tasks, language, theme }));
  }, [tasks, language, theme, hydrated]);

  const value = useMemo<AppContextValue>(() => ({
    tasks,
    language,
    theme,
    hydrated,
    isRTL: language === 'ar',
    colors: theme === 'dark' ? colors.dark : colors.light,
    toggleLanguage: () => setLanguage((current) => current === 'ar' ? 'en' : 'ar'),
    toggleTheme: () => setTheme((current) => current === 'light' ? 'dark' : 'light'),
    addTask: (title, category) => setTasks((current) => [{ id: makeId(), title, titleAr: title, category, completed: false, createdAt: todayKey() }, ...current]),
    updateTask: (id, title, category) => setTasks((current) => current.map((task) => task.id === id ? { ...task, title, titleAr: title, category } : task)),
    toggleTask: (id) => setTasks((current) => current.map((task) => task.id === id ? { ...task, completed: !task.completed } : task)),
    deleteTask: (id) => setTasks((current) => current.filter((task) => task.id !== id)),
    clearCompleted: () => setTasks((current) => current.filter((task) => !task.completed)),
    t: (key) => dictionary[language][key],
  }), [tasks, language, theme, hydrated]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside AppProvider');
  return context;
}

export function getGreeting(language: Language) {
  const hour = new Date().getHours();
  const key = hour < 12 ? 'hello' : hour < 18 ? 'helloAfternoon' : 'helloEvening';
  return dictionary[language][key];
}
