import React from 'react';
import { View, StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

// Import screen components
import AddMatchScreen from './screens/AddMatchScreen';
import RankingScreen from './screens/RankingScreen';
import StatsScreen from './screens/StatsScreen';
import HistoryScreen from './screens/HistoryScreen';

const Tab = createBottomTabNavigator();

export default function App() {
  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <Tab.Navigator
          screenOptions={({ route }) => ({
            tabBarIcon: ({ focused, color, size }) => {
              let iconName: string;

              if (route.name === 'Añadir Partido') {
                iconName = focused ? 'add-circle' : 'add-circle-outline';
              } else if (route.name === 'Ranking') {
                iconName = focused ? 'trophy' : 'trophy-outline';
              } else if (route.name === 'Estadísticas') {
                iconName = focused ? 'stats-chart' : 'stats-chart-outline';
              } else if (route.name === 'Historial') {
                iconName = focused ? 'time' : 'time-outline';
              } else {
                iconName = 'help-circle-outline';
              }

              return <Ionicons name={iconName as any} size={size} color={color} />;
            },
            tabBarActiveTintColor: '#007AFF',
            tabBarInactiveTintColor: 'gray',
            tabBarStyle: {
              backgroundColor: '#f8f9fa',
              borderTopWidth: 1,
              borderTopColor: '#e9ecef',
              paddingBottom: 5,
              height: 60,
            },
            headerStyle: {
              backgroundColor: '#007AFF',
            },
            headerTintColor: '#fff',
            headerTitleStyle: {
              fontWeight: 'bold',
            },
          })}
        >
          <Tab.Screen 
            name="Añadir Partido" 
            component={AddMatchScreen}
            options={{ title: 'Nuevo Partido' }}
          />
          <Tab.Screen 
            name="Ranking" 
            component={RankingScreen}
            options={{ title: 'Ranking' }}
          />
          <Tab.Screen 
            name="Estadísticas" 
            component={StatsScreen}
            options={{ title: 'Estadísticas' }}
          />
          <Tab.Screen 
            name="Historial" 
            component={HistoryScreen}
            options={{ title: 'Historial de Partidos' }}
          />
        </Tab.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
});