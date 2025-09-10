import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  TextInput,
  ActivityIndicator,
  FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

const EXPO_PUBLIC_BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface User {
  id: string;
  username: string;
  role: string;
  created_at: string;
}

interface Player {
  id: string;
  name: string;
  alias: string;
  matches_played: number;
  matches_won: number;
  matches_lost: number;
  ranking_points: number;
}

interface Match {
  id: string;
  is_singles: boolean;
  player1_name?: string;
  player2_name?: string;
  team1_player1_name?: string;
  team1_player2_name?: string;
  team2_player1_name?: string;
  team2_player2_name?: string;
  player1_score?: number;
  player2_score?: number;
  team1_score?: number;
  team2_score?: number;
  winner: string;
  date_played: string;
}

export default function AdminScreen() {
  const router = useRouter();
  const [currentUser] = useState('admin'); // Temporal - implementar auth real después
  const [currentUserRole] = useState('admin'); // Temporal
  const [users, setUsers] = useState<User[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [newUsername, setNewUsername] = useState('');
  const [newUserRole, setNewUserRole] = useState('user');
  const [creating, setCreating] = useState(false);
  const [showDeletePlayers, setShowDeletePlayers] = useState(false);
  const [showDeleteMatches, setShowDeleteMatches] = useState(false);

  useEffect(() => {
    if (currentUserRole !== 'admin') {
      Alert.alert('Acceso Denegado', 'Solo los administradores pueden acceder a esta sección');
      router.back();
      return;
    }
    fetchAllData();
  }, []);

  const fetchAllData = async () => {
    try {
      await Promise.all([
        fetchUsers(),
        fetchPlayers(),
        fetchMatches()
      ]);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchUsers = async () => {
    try {
      // Como no tenemos endpoint de listar usuarios, simularemos algunos usuarios
      const mockUsers: User[] = [
        {
          id: '1',
          username: 'admin',
          role: 'admin',
          created_at: new Date().toISOString(),
        },
        {
          id: '2',
          username: 'usuario1',
          role: 'user',
          created_at: new Date().toISOString(),
        },
        {
          id: '3',
          username: 'usuario2',
          role: 'user',
          created_at: new Date().toISOString(),
        },
      ];
      setUsers(mockUsers);
    } catch (error) {
      console.error('Error fetching users:', error);
    }
  };

  const fetchPlayers = async () => {
    try {
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/players`);
      if (response.ok) {
        const data = await response.json();
        setPlayers(data);
      }
    } catch (error) {
      console.error('Error fetching players:', error);
    }
  };

  const fetchMatches = async () => {
    try {
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/matches`);
      if (response.ok) {
        const data = await response.json();
        setMatches(data);
      }
    } catch (error) {
      console.error('Error fetching matches:', error);
    }
  };

  const deletePlayer = async (playerId: string, playerAlias: string) => {
    Alert.alert(
      'Confirmar Eliminación',
      `¿Estás seguro de que deseas eliminar al jugador "${playerAlias}"?\n\nEsta acción no se puede deshacer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/players/${playerId}?deleted_by=${currentUser}`, {
                method: 'DELETE',
              });

              if (response.ok) {
                Alert.alert('Éxito', `Jugador "${playerAlias}" eliminado correctamente`);
                await fetchPlayers(); // Refresh the list
              } else {
                const error = await response.json();
                Alert.alert('Error', error.detail || 'Error al eliminar el jugador');
              }
            } catch (error) {
              Alert.alert('Error', 'No se pudo conectar con el servidor');
              console.error('Error deleting player:', error);
            }
          }
        }
      ]
    );
  };

  const deleteMatch = async (matchId: string) => {
    Alert.alert(
      'Confirmar Eliminación',
      '¿Estás seguro de que deseas eliminar este partido?\n\nEsta acción no se puede deshacer y afectará las estadísticas.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/matches/${matchId}?deleted_by=${currentUser}`, {
                method: 'DELETE',
              });

              if (response.ok) {
                Alert.alert('Éxito', 'Partido eliminado correctamente');
                await Promise.all([fetchMatches(), fetchPlayers()]); // Refresh both lists
              } else {
                const error = await response.json();
                Alert.alert('Error', error.detail || 'Error al eliminar el partido');
              }
            } catch (error) {
              Alert.alert('Error', 'No se pudo conectar con el servidor');
              console.error('Error deleting match:', error);
            }
          }
        }
      ]
    );
  };

  const resetSystem = async () => {
    Alert.alert(
      '⚠️ PELIGRO: Restablecer Sistema',
      'Esta acción eliminará TODOS los datos:\n\n• Todos los jugadores\n• Todos los partidos\n• Todas las estadísticas\n\n¿Estás COMPLETAMENTE seguro?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'SÍ, ELIMINAR TODO',
          style: 'destructive',
          onPress: async () => {
            Alert.alert(
              'ÚLTIMA CONFIRMACIÓN',
              'Esta es tu última oportunidad de cancelar.\n\n¿Proceder con la eliminación total?',
              [
                { text: 'Cancelar', style: 'cancel' },
                {
                  text: 'ELIMINAR TODO',
                  style: 'destructive',
                  onPress: async () => {
                    try {
                      // Usar el nuevo endpoint de reset del sistema
                      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/reset-system`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                      });

                      if (response.ok) {
                        const result = await response.json();
                        Alert.alert(
                          'Sistema Restablecido', 
                          `Todos los datos han sido eliminados correctamente:\n\n• ${result.deleted.players} jugadores\n• ${result.deleted.matches} partidos\n• ${result.deleted.ranking_history} entradas de ranking`
                        );
                        await fetchAllData(); // Refresh all data
                      } else {
                        const error = await response.json();
                        Alert.alert('Error', error.detail || 'Error al restablecer el sistema');
                      }
                    } catch (error) {
                      Alert.alert('Error', 'No se pudo conectar con el servidor');
                      console.error('Error resetting system:', error);
                    }
                  }
                }
              ]
            );
          }
        }
      ]
    );
  };

  const createUser = async () => {
    if (!newUsername.trim()) {
      Alert.alert('Error', 'El nombre de usuario es requerido');
      return;
    }

    setCreating(true);
    try {
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/users`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: newUsername.trim(),
          role: newUserRole,
        }),
      });

      if (response.ok) {
        const newUser = await response.json();
        setUsers(prev => [...prev, newUser]);
        setNewUsername('');
        setNewUserRole('user');
        Alert.alert('Éxito', 'Usuario creado correctamente');
      } else {
        const error = await response.json();
        Alert.alert('Error', error.detail || 'Error al crear el usuario');
      }
    } catch (error) {
      Alert.alert('Error', 'No se pudo conectar con el servidor');
      console.error('Error creating user:', error);
    } finally {
      setCreating(false);
    }
  };

  const renderUserItem = (user: User) => (
    <View key={user.id} style={styles.userItem}>
      <View style={styles.userInfo}>
        <Text style={styles.username}>{user.username}</Text>
        <View style={styles.roleContainer}>
          <View style={[
            styles.roleBadge,
            user.role === 'admin' ? styles.adminBadge : styles.userBadge
          ]}>
            <Text style={[
              styles.roleText,
              user.role === 'admin' ? styles.adminText : styles.userText
            ]}>
              {user.role === 'admin' ? 'Administrador' : 'Usuario'}
            </Text>
          </View>
        </View>
      </View>
      <View style={styles.userActions}>
        <Ionicons 
          name={user.role === 'admin' ? 'shield-checkmark' : 'person'} 
          size={24} 
          color={user.role === 'admin' ? '#ff9500' : '#007AFF'} 
        />
      </View>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text style={styles.loadingText}>Cargando usuarios...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#007AFF" />
        </TouchableOpacity>
        <Text style={styles.title}>Administración</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.scrollView}>
        <View style={styles.content}>
          
          {/* Current User Info */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Usuario Actual</Text>
            <View style={styles.currentUserContainer}>
              <Ionicons name="person-circle" size={40} color="#007AFF" />
              <View style={styles.currentUserInfo}>
                <Text style={styles.currentUsername}>{currentUser}</Text>
                <Text style={styles.currentUserRole}>
                  Rol: {currentUserRole === 'admin' ? 'Administrador' : 'Usuario'}
                </Text>
              </View>
            </View>
          </View>

          {/* Create New User */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Crear Nuevo Usuario</Text>
            
            <TextInput
              style={styles.input}
              placeholder="Nombre de usuario"
              value={newUsername}
              onChangeText={setNewUsername}
            />

            <View style={styles.roleSelectionContainer}>
              <Text style={styles.roleSelectionLabel}>Rol:</Text>
              <View style={styles.roleOptions}>
                <TouchableOpacity
                  style={[
                    styles.roleOption,
                    newUserRole === 'user' && styles.selectedRoleOption
                  ]}
                  onPress={() => setNewUserRole('user')}
                >
                  <Text style={[
                    styles.roleOptionText,
                    newUserRole === 'user' && styles.selectedRoleOptionText
                  ]}>
                    Usuario
                  </Text>
                </TouchableOpacity>
                
                <TouchableOpacity
                  style={[
                    styles.roleOption,
                    newUserRole === 'admin' && styles.selectedRoleOption
                  ]}
                  onPress={() => setNewUserRole('admin')}
                >
                  <Text style={[
                    styles.roleOptionText,
                    newUserRole === 'admin' && styles.selectedRoleOptionText
                  ]}>
                    Administrador
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.createButton, creating && styles.createButtonDisabled]}
              onPress={createUser}
              disabled={creating}
            >
              <Text style={styles.createButtonText}>
                {creating ? 'Creando...' : 'Crear Usuario'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Users List */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Usuarios del Sistema</Text>
            
            {users.map(renderUserItem)}
          </View>

          {/* Delete Options for Admin */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Opciones de Administrador</Text>
            
            <TouchableOpacity
              style={styles.dangerButton}
              onPress={() => setShowDeletePlayers(!showDeletePlayers)}
            >
              <Ionicons name="trash" size={20} color="#ff3b30" />
              <Text style={styles.dangerButtonText}>
                {showDeletePlayers ? 'Ocultar' : 'Eliminar'} Jugadores ({players.length})
              </Text>
              <Ionicons 
                name={showDeletePlayers ? "chevron-up" : "chevron-down"} 
                size={20} 
                color="#ff3b30" 
              />
            </TouchableOpacity>

            {showDeletePlayers && (
              <View style={styles.deleteSection}>
                <Text style={styles.deleteSectionTitle}>Selecciona jugadores para eliminar:</Text>
                <FlatList
                  data={players}
                  keyExtractor={(item) => item.id}
                  renderItem={({ item }) => (
                    <View style={styles.deleteItem}>
                      <View style={styles.deleteItemInfo}>
                        <Text style={styles.deleteItemName}>{item.alias}</Text>
                        <Text style={styles.deleteItemFullName}>({item.name})</Text>
                        <Text style={styles.deleteItemStats}>
                          {item.matches_played} partidos - {item.ranking_points} pts
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={styles.deleteItemButton}
                        onPress={() => deletePlayer(item.id, item.alias)}
                      >
                        <Ionicons name="trash" size={18} color="#ff3b30" />
                      </TouchableOpacity>
                    </View>
                  )}
                  scrollEnabled={false}
                  ListEmptyComponent={
                    <Text style={styles.emptyText}>No hay jugadores para eliminar</Text>
                  }
                />
              </View>
            )}

            <TouchableOpacity
              style={styles.dangerButton}
              onPress={() => setShowDeleteMatches(!showDeleteMatches)}
            >
              <Ionicons name="trash" size={20} color="#ff3b30" />
              <Text style={styles.dangerButtonText}>
                {showDeleteMatches ? 'Ocultar' : 'Eliminar'} Partidos ({matches.length})
              </Text>
              <Ionicons 
                name={showDeleteMatches ? "chevron-up" : "chevron-down"} 
                size={20} 
                color="#ff3b30" 
              />
            </TouchableOpacity>

            {showDeleteMatches && (
              <View style={styles.deleteSection}>
                <Text style={styles.deleteSectionTitle}>Selecciona partidos para eliminar:</Text>
                <FlatList
                  data={matches.slice(0, 10)} // Solo mostrar los últimos 10 para evitar overflow
                  keyExtractor={(item) => item.id}
                  renderItem={({ item }) => (
                    <View style={styles.deleteItem}>
                      <View style={styles.deleteItemInfo}>
                        <Text style={styles.deleteItemName}>
                          {item.is_singles 
                            ? `${item.player1_name} vs ${item.player2_name}`
                            : `${item.team1_player1_name} & ${item.team1_player2_name} vs ${item.team2_player1_name} & ${item.team2_player2_name}`
                          }
                        </Text>
                        <Text style={styles.deleteItemStats}>
                          {new Date(item.date_played).toLocaleDateString('es-ES')} - Ganador: {item.winner}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={styles.deleteItemButton}
                        onPress={() => deleteMatch(item.id)}
                      >
                        <Ionicons name="trash" size={18} color="#ff3b30" />
                      </TouchableOpacity>
                    </View>
                  )}
                  scrollEnabled={false}
                  ListEmptyComponent={
                    <Text style={styles.emptyText}>No hay partidos para eliminar</Text>
                  }
                />
                {matches.length > 10 && (
                  <Text style={styles.moreItemsText}>
                    Y {matches.length - 10} partidos más...
                  </Text>
                )}
              </View>
            )}

            <TouchableOpacity
              style={styles.warningButton}
              onPress={resetSystem}
            >
              <Ionicons name="refresh" size={20} color="#ff9500" />
              <Text style={styles.warningButtonText}>Restablecer Sistema Completo</Text>
            </TouchableOpacity>
          </View>

          {/* Permissions Info */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Permisos del Sistema</Text>
            
            <View style={styles.permissionItem}>
              <View style={styles.permissionHeader}>
                <Ionicons name="shield-checkmark" size={20} color="#ff9500" />
                <Text style={styles.permissionTitle}>Administrador</Text>
              </View>
              <Text style={styles.permissionDescription}>
                • Puede crear, editar y eliminar partidos{'\n'}
                • Puede gestionar jugadores{'\n'}
                • Puede ver y modificar todas las estadísticas{'\n'}
                • Acceso completo al sistema
              </Text>
            </View>

            <View style={styles.permissionItem}>
              <View style={styles.permissionHeader}>
                <Ionicons name="person" size={20} color="#007AFF" />
                <Text style={styles.permissionTitle}>Usuario</Text>
              </View>
              <Text style={styles.permissionDescription}>
                • Puede registrar nuevos partidos{'\n'}
                • Puede ver ranking y estadísticas{'\n'}
                • Solo lectura para datos existentes{'\n'}
                • No puede modificar partidos existentes
              </Text>
            </View>
          </View>

        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  backButton: {
    padding: 5,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  placeholder: {
    width: 34,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  section: {
    marginBottom: 25,
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 15,
  },
  currentUserContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  currentUserInfo: {
    marginLeft: 15,
  },
  currentUsername: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  currentUserRole: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 15,
    backgroundColor: '#fff',
  },
  roleSelectionContainer: {
    marginBottom: 20,
  },
  roleSelectionLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 10,
  },
  roleOptions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  roleOption: {
    flex: 0.48,
    padding: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#ddd',
    alignItems: 'center',
  },
  selectedRoleOption: {
    borderColor: '#007AFF',
    backgroundColor: '#007AFF',
  },
  roleOptionText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
  },
  selectedRoleOptionText: {
    color: 'white',
  },
  createButton: {
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
  },
  createButtonDisabled: {
    backgroundColor: '#ccc',
  },
  createButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  userItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  userInfo: {
    flex: 1,
  },
  username: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 5,
  },
  roleContainer: {
    flexDirection: 'row',
  },
  roleBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  adminBadge: {
    backgroundColor: '#fff3cd',
  },
  userBadge: {
    backgroundColor: '#d1ecf1',
  },
  roleText: {
    fontSize: 12,
    fontWeight: '600',
  },
  adminText: {
    color: '#856404',
  },
  userText: {
    color: '#0c5460',
  },
  userActions: {
    marginLeft: 10,
  },
  permissionItem: {
    marginBottom: 20,
  },
  permissionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  permissionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginLeft: 8,
  },
  permissionDescription: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  dangerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff5f5',
    borderWidth: 1,
    borderColor: '#fecaca',
    padding: 15,
    borderRadius: 8,
    marginBottom: 10,
  },
  dangerButtonText: {
    marginLeft: 10,
    fontSize: 16,
    color: '#ff3b30',
    fontWeight: '500',
  },
  warningButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fed7aa',
    padding: 15,
    borderRadius: 8,
    marginBottom: 10,
  },
  warningButtonText: {
    marginLeft: 10,
    fontSize: 16,
    color: '#ff9500',
    fontWeight: '500',
  },
  deleteSection: {
    marginTop: 10,
    backgroundColor: '#fef2f2',
    borderRadius: 8,
    padding: 10,
  },
  deleteSectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#991b1b',
    marginBottom: 10,
  },
  deleteItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 5,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  deleteItemInfo: {
    flex: 1,
  },
  deleteItemName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  deleteItemFullName: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
    marginTop: 2,
  },
  deleteItemStats: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  deleteItemButton: {
    padding: 8,
    borderRadius: 6,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ff3b30',
  },
  emptyText: {
    textAlign: 'center',
    color: '#999',
    fontSize: 14,
    paddingVertical: 10,
  },
  moreItemsText: {
    textAlign: 'center',
    color: '#666',
    fontSize: 12,
    fontStyle: 'italic',
    marginTop: 10,
  },
});