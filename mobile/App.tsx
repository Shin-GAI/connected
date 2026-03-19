import React, { useEffect } from 'react'
import { NavigationContainer } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import * as Notifications from 'expo-notifications'
import { HomeScreen } from './src/screens/HomeScreen'
import { ThrowScreen } from './src/screens/ThrowScreen'
import { WatchScreen } from './src/screens/WatchScreen'
import { ReceiveScreen } from './src/screens/ReceiveScreen'
import { RestConfirmScreen } from './src/screens/RestConfirmScreen'
import { EndChainScreen } from './src/screens/EndChainScreen'
import { SettingsScreen } from './src/screens/SettingsScreen'
import { ReportModalScreen } from './src/screens/ReportModalScreen'
import { rehydrateStore } from './src/store/appStore'

const Stack = createNativeStackNavigator()

// Configure how notifications are handled when app is in foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
})

export default function App() {
  useEffect(() => {
    rehydrateStore()
  }, [])

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <NavigationContainer>
          <Stack.Navigator
            initialRouteName="Home"
            screenOptions={{
              headerShown: false,
              animation: 'slide_from_right',
              contentStyle: { backgroundColor: '#FAFAF8' },
            }}
          >
            <Stack.Screen name="Home" component={HomeScreen} />
            <Stack.Screen
              name="Throw"
              component={ThrowScreen}
              options={{ animation: 'slide_from_bottom' }}
            />
            <Stack.Screen name="Watch" component={WatchScreen} />
            <Stack.Screen
              name="Receive"
              component={ReceiveScreen}
              options={{ animation: 'slide_from_bottom', gestureEnabled: false }}
            />
            <Stack.Screen
              name="RestConfirm"
              component={RestConfirmScreen}
              options={{ animation: 'slide_from_bottom' }}
            />
            <Stack.Screen name="EndChain" component={EndChainScreen} />
            <Stack.Screen name="Settings" component={SettingsScreen} />
            <Stack.Screen
              name="ReportModal"
              component={ReportModalScreen}
              options={{ animation: 'slide_from_bottom', presentation: 'modal' }}
            />
          </Stack.Navigator>
        </NavigationContainer>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}
