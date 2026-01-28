import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { PersistGate } from "redux-persist/integration/react"
import { store, persistor } from '../store';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';
import { useEffect } from "react"
import * as Notifications from "expo-notifications"
import { useColorScheme } from '../hooks/use-color-scheme';
import { registerForPushNotificationsAsync } from '../utils/notifications';
import { restoreAuth } from "../store/authSlice";


Notifications.setNotificationHandler({
   handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
   }),
})




export const unstable_settings = {
   anchor: '(tabs)',
};


function BootstrapAuth({ children }) {
   const dispatch = useDispatch();
   const { token, user } = useSelector(state => state.auth);

   useEffect(() => {
      if (token && user) {
         dispatch(restoreAuth({ token, user }));
      }
   }, []);

   return children;
}

export default function RootLayout() {
   const colorScheme = useColorScheme();

   useEffect(() => {
      registerForPushNotificationsAsync()
   }, [])


   return (
      <Provider store={store}>
         <PersistGate loading={null} persistor={persistor}>
            <BootstrapAuth>
               <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
                  <Stack screenOptions={{ headerShown: false }}>
                     <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                     <Stack.Screen name="(admin)" options={{ headerShown: false }} />
                     <Stack.Screen
                        name="modal"
                        options={{ presentation: 'modal', title: 'Modal' }}
                     />
                  </Stack>
                  <StatusBar style="auto" />
               </ThemeProvider>
            </BootstrapAuth>
         </PersistGate>
      </Provider>
   );
}
