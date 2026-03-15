/**
 * jest.setup.js — Mocks globaux SportSpot
 *
 * Ce fichier est chargé via setupFilesAfterEnv AVANT chaque fichier de test.
 * Il mocke UNIQUEMENT les modules natifs/Expo qui ne peuvent pas s'exécuter
 * en environnement Node.js (Jest). Les mocks Firebase (firestore/auth) sont
 * intentionnellement laissés AUX FICHIERS DE TEST pour un contrôle précis
 * par scénario (succès, erreur réseau, rollback, etc.).
 */

// ─── AsyncStorage (module natif) ──────────────────────────────────────────────
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// ─── Firebase Config Local ────────────────────────────────────────────────────
// On mock le singleton Firebase pour éviter l'initialisation réelle de l'app.
// Les tests contrôlent le comportement via jest.mock('firebase/firestore') etc.
jest.mock('./src/config/firebase', () => ({
  auth: {
    currentUser: null,
    signOut: jest.fn().mockResolvedValue(undefined),
  },
  db: { _isMockFirestore: true },
  storage: { _isMockStorage: true },
}));

// ─── Expo Linear Gradient ─────────────────────────────────────────────────────
jest.mock('expo-linear-gradient', () => ({
  LinearGradient: 'LinearGradient',
}));

// ─── expo-constants ───────────────────────────────────────────────────────────
jest.mock('expo-constants', () => ({
  default: { expoConfig: { name: 'SportSpot', version: '1.0.0' } },
}));

// ─── expo-notifications ───────────────────────────────────────────────────────
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  requestPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  getExpoPushTokenAsync: jest.fn().mockResolvedValue({ data: 'ExponentPushToken[test-token]' }),
  addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  setNotificationHandler: jest.fn(),
  AndroidImportance: { MAX: 5 },
  setNotificationChannelAsync: jest.fn().mockResolvedValue(null),
}));

// ─── expo-device ──────────────────────────────────────────────────────────────
jest.mock('expo-device', () => ({ isDevice: true, osName: 'iOS' }));

// ─── expo-camera ──────────────────────────────────────────────────────────────
jest.mock('expo-camera', () => ({
  Camera: {
    requestCameraPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  },
  CameraView: 'CameraView',
  useCameraPermissions: jest.fn(() => [{ granted: true }, jest.fn()]),
}));

// ─── expo-av ──────────────────────────────────────────────────────────────────
jest.mock('expo-av', () => ({
  Video: 'Video',
  ResizeMode: { COVER: 'cover', CONTAIN: 'contain', STRETCH: 'stretch' },
}));

// ─── expo-sharing ─────────────────────────────────────────────────────────────
jest.mock('expo-sharing', () => ({
  shareAsync: jest.fn().mockResolvedValue(undefined),
  isAvailableAsync: jest.fn().mockResolvedValue(true),
}));

// ─── expo-image-picker ────────────────────────────────────────────────────────
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn().mockResolvedValue({ canceled: true, assets: [] }),
  launchCameraAsync: jest.fn().mockResolvedValue({ canceled: true, assets: [] }),
  MediaTypeOptions: { Images: 'Images', All: 'All', Videos: 'Videos' },
  requestMediaLibraryPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
}));

// ─── expo-location ────────────────────────────────────────────────────────────
jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  getCurrentPositionAsync: jest.fn().mockResolvedValue({
    coords: { latitude: 48.8566, longitude: 2.3522, altitude: 0, accuracy: 10 },
  }),
  watchPositionAsync: jest.fn(() => ({ remove: jest.fn() })),
  Accuracy: { Balanced: 3, High: 4, Highest: 5 },
}));

// ─── expo-print ───────────────────────────────────────────────────────────────
jest.mock('expo-print', () => ({
  printAsync: jest.fn().mockResolvedValue(undefined),
  printToFileAsync: jest.fn().mockResolvedValue({ uri: 'file://mock-output.pdf' }),
}));

// ─── expo-file-system ─────────────────────────────────────────────────────────
jest.mock('expo-file-system', () => ({
  documentDirectory: 'file://mock-documents/',
  cacheDirectory: 'file://mock-cache/',
  downloadAsync: jest.fn().mockResolvedValue({ uri: 'file://mock-download.pdf', status: 200 }),
  readAsStringAsync: jest.fn().mockResolvedValue(''),
  writeAsStringAsync: jest.fn().mockResolvedValue(undefined),
  deleteAsync: jest.fn().mockResolvedValue(undefined),
  getInfoAsync: jest.fn().mockResolvedValue({ exists: false }),
}));

// ─── expo-document-picker ─────────────────────────────────────────────────────
jest.mock('expo-document-picker', () => ({
  getDocumentAsync: jest.fn().mockResolvedValue({ canceled: true }),
}));

// ─── expo-blur ────────────────────────────────────────────────────────────────
jest.mock('expo-blur', () => ({ BlurView: 'BlurView' }));

// ─── react-native-safe-area-context ───────────────────────────────────────────
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return {
    SafeAreaProvider: ({ children }) => children,
    SafeAreaView: View,
    useSafeAreaInsets: () => ({ top: 44, bottom: 34, left: 0, right: 0 }),
    SafeAreaInsetsContext: {
      Consumer: ({ children }) => children({ top: 44, bottom: 34, left: 0, right: 0 }),
      Provider: ({ children }) => children,
    },
    initialWindowMetrics: {
      insets: { top: 44, bottom: 34, left: 0, right: 0 },
      frame: { x: 0, y: 0, width: 390, height: 844 },
    },
  };
});

// ─── react-native-gesture-handler ─────────────────────────────────────────────
jest.mock('react-native-gesture-handler', () => {
  const { View, ScrollView, FlatList, TouchableOpacity } = require('react-native');
  return {
    GestureHandlerRootView: View,
    Swipeable: View,
    DrawerLayout: View,
    ScrollView,
    FlatList,
    PanGestureHandler: View,
    TapGestureHandler: View,
    LongPressGestureHandler: View,
    PinchGestureHandler: View,
    RotationGestureHandler: View,
    TouchableOpacity,
    TouchableHighlight: TouchableOpacity,
    TouchableNativeFeedback: TouchableOpacity,
    TouchableWithoutFeedback: TouchableOpacity,
    State: { BEGAN: 2, ACTIVE: 4, END: 5, FAILED: 1, CANCELLED: 3, UNDETERMINED: 0 },
    Directions: { RIGHT: 1, LEFT: 2, UP: 4, DOWN: 8 },
  };
});

// ─── react-native-screens ─────────────────────────────────────────────────────
jest.mock('react-native-screens', () => ({
  enableScreens: jest.fn(),
  Screen: 'Screen',
  ScreenContainer: 'ScreenContainer',
  NativeScreen: 'NativeScreen',
  NativeScreenContainer: 'NativeScreenContainer',
}));

// ─── react-native-maps ────────────────────────────────────────────────────────
jest.mock('react-native-maps', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: View,
    Marker: View,
    Callout: View,
    Circle: View,
    Polygon: View,
    Polyline: View,
    PROVIDER_GOOGLE: 'google',
    PROVIDER_DEFAULT: 'default',
  };
});

// ─── react-native-svg ─────────────────────────────────────────────────────────
jest.mock('react-native-svg', () => ({
  Svg: 'Svg',
  Path: 'Path',
  Circle: 'Circle',
  Rect: 'Rect',
  Ellipse: 'Ellipse',
  G: 'G',
  Text: 'SvgText',
  TSpan: 'TSpan',
  Line: 'Line',
  Defs: 'Defs',
  LinearGradient: 'SvgLinearGradient',
  RadialGradient: 'SvgRadialGradient',
  Stop: 'Stop',
  ClipPath: 'ClipPath',
  Mask: 'Mask',
  Use: 'Use',
  Pattern: 'Pattern',
}));

// ─── react-native-qrcode-svg ──────────────────────────────────────────────────
jest.mock('react-native-qrcode-svg', () => 'QRCodeSvg');

// ─── react-native-webview ─────────────────────────────────────────────────────
jest.mock('react-native-webview', () => ({ WebView: 'WebView' }));

// ─── react-native-autocomplete-input ──────────────────────────────────────────
jest.mock('react-native-autocomplete-input', () => 'AutocompleteInput');

// ─── react-native-pdf-thumbnail ───────────────────────────────────────────────
jest.mock('react-native-pdf-thumbnail', () => ({
  generate: jest.fn().mockResolvedValue({ uri: 'file://mock-thumb.png', width: 200, height: 280 }),
}));

// ─── Lucide React Native (icônes) ─────────────────────────────────────────────
// Proxy universel : tout import d'icône retourne un string unique par nom.
// ex: import { Star } from 'lucide-react-native' → 'StarIcon'
jest.mock('lucide-react-native', () =>
  new Proxy({}, { get: (_, name) => (name === '__esModule' ? true : `${String(name)}Icon`) })
);

// ─── Helpers globaux ──────────────────────────────────────────────────────────
// Supprimer les warnings React prévisibles (composants natifs mockés, act(), etc.)
const _originalConsoleError = console.error;
const _originalConsoleWarn = console.warn;

beforeAll(() => {
  console.error = (...args) => {
    const msg = typeof args[0] === 'string' ? args[0] : '';
    if (
      msg.includes('Warning:') ||
      msg.includes('act(') ||
      msg.includes('not wrapped in act') ||
      msg.includes('Each child in a list') ||
      // Logs internes d'authService dans les scénarios d'erreur intentionnels
      msg.includes('Erreur Firestore pendant inscription') ||
      msg.includes('Erreur Firestore pendant inscription salle') ||
      msg.includes('Erreur lecture role:')
    ) {
      return;
    }
    _originalConsoleError(...args);
  };
  console.warn = (...args) => {
    const msg = typeof args[0] === 'string' ? args[0] : '';
    if (msg.includes('Animated:') || msg.includes('componentWillReceiveProps')) return;
    _originalConsoleWarn(...args);
  };
});

afterAll(() => {
  console.error = _originalConsoleError;
  console.warn = _originalConsoleWarn;
});
