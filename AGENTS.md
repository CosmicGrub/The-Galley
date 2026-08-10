# Build guidelines for this project (Galley)

Any AI coding agent or developer working in this repository MUST follow the
Expo UI conventions documented in EXPO_GUIDELINES.md. Key rules:

- NativeTabs with SF Symbol icons; not JS tabs or vector-icons
- expo-sqlite kv-store for storage; never AsyncStorage
- Color semantic API from expo-router; not raw hex tables
- React.use not React.useContext; process.env.EXPO_OS not Platform.OS
- expo-router stacks with native large titles; titles in Stack.Screen options
- boxShadow and borderCurve continuous; never legacy shadow or elevation
- Reanimated entering and layout animations; selectable text; tabular-nums
- Routes live only in app/; everything else under src/ with @/ aliases

Full ruleset: see EXPO_GUIDELINES.md
