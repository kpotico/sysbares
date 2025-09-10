import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Image,
  Modal,
  FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

const EXPO_PUBLIC_BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface MatchData {
  is_singles: boolean;
  match_type: string;
  player1_name: string;
  player2_name: string;
  team1_player1_name: string;
  team1_player2_name: string;
  team2_player1_name: string;
  team2_player2_name: string;
  player1_score: number | null;
  player2_score: number | null;
  team1_score: number | null;
  team2_score: number | null;
  winner: string;
  photo_base64: string | null;
  created_by: string;
}

interface PlayerSearchResult {
  name: string;
  alias?: string;
  display_name: string;
}

// Modal para registro rápido de jugadores
const NewPlayerModal = ({ visible, onClose, onPlayerCreated }: {
  visible: boolean;
  onClose: () => void;
  onPlayerCreated: (playerName: string) => void;
}) => {
  const [playerName, setPlayerName] = useState('');
  const [playerAlias, setPlayerAlias] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCreatePlayer = async () => {
    if (!playerAlias.trim()) {
      Alert.alert('Error', 'El alias del jugador es requerido');
      return;
    }

    if (!playerName.trim()) {
      Alert.alert('Error', 'El nombre completo del jugador es requerido');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/players`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: playerName.trim(),
          alias: playerAlias.trim()
        }),
      });

      if (response.ok) {
        const createdPlayer = await response.json();
        Alert.alert('Éxito', `Jugador "${createdPlayer.alias}" registrado correctamente`);
        onPlayerCreated(createdPlayer.alias); // Usar alias del jugador creado
        setPlayerName('');
        setPlayerAlias('');
        onClose();
      } else {
        const error = await response.json();
        Alert.alert('Error', error.detail || 'Error al crear el jugador');
      }
    } catch (error) {
      Alert.alert('Error', 'No se pudo conectar con el servidor');
      console.error('Error creating player:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Registrar Nuevo Jugador</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          <TextInput
            style={styles.modalInput}
            placeholder="Alias/Apodo del jugador *"
            value={playerAlias}
            onChangeText={setPlayerAlias}
          />
          
          <TextInput
            style={styles.modalInput}
            placeholder="Nombre completo del jugador *"
            value={playerName}
            onChangeText={setPlayerName}
          />

          <View style={styles.modalButtons}>
            <TouchableOpacity 
              style={styles.modalButtonCancel} 
              onPress={onClose}
            >
              <Text style={styles.modalButtonCancelText}>Cancelar</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.modalButtonCreate, loading && styles.modalButtonDisabled]} 
              onPress={handleCreatePlayer}
              disabled={loading}
            >
              <Text style={styles.modalButtonCreateText}>
                {loading ? 'Creando...' : 'Crear'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

// Componente selector de jugadores
const PlayerSelector = ({ 
  label, 
  selectedPlayer, 
  onPlayerSelect, 
  onNewPlayer 
}: {
  label: string;
  selectedPlayer: string;
  onPlayerSelect: (player: string) => void;
  onNewPlayer: () => void;
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [players, setPlayers] = useState<PlayerSearchResult[]>([]);
  const [loading, setLoading] = useState(false);

  const searchPlayers = async (query: string) => {
    setLoading(true);
    try {
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/players/search?q=${encodeURIComponent(query)}`);
      if (response.ok) {
        const data = await response.json();
        setPlayers(data);
      }
    } catch (error) {
      console.error('Error searching players:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      searchPlayers(searchQuery);
    }
  }, [isOpen, searchQuery]);

  const renderPlayerItem = ({ item }: { item: PlayerSearchResult }) => (
    <TouchableOpacity
      style={styles.playerItem}
      onPress={() => {
        onPlayerSelect(item.alias); // Usar alias en lugar de name
        setIsOpen(false);
        setSearchQuery('');
      }}
    >
      <Text style={styles.playerItemText}>{item.display_name}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.playerSelectorContainer}>
      <Text style={styles.playerSelectorLabel}>{label}</Text>
      
      <TouchableOpacity
        style={styles.playerSelectorButton}
        onPress={() => setIsOpen(true)}
      >
        <Text style={[
          styles.playerSelectorButtonText,
          !selectedPlayer && styles.playerSelectorPlaceholder
        ]}>
          {selectedPlayer || 'Seleccionar jugador (alias)'}
        </Text>
        <Ionicons name="chevron-down" size={20} color="#666" />
      </TouchableOpacity>

      <Modal visible={isOpen} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.playerModalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Seleccionar Jugador</Text>
              <TouchableOpacity onPress={() => setIsOpen(false)}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.modalInput}
              placeholder="Buscar jugador..."
              value={searchQuery}
              onChangeText={setSearchQuery}
            />

            <TouchableOpacity
              style={styles.newPlayerButton}
              onPress={() => {
                setIsOpen(false);
                onNewPlayer();
              }}
            >
              <Ionicons name="add" size={20} color="#007AFF" />
              <Text style={styles.newPlayerButtonText}>Registrar nuevo jugador</Text>
            </TouchableOpacity>

            <FlatList
              data={players}
              renderItem={renderPlayerItem}
              keyExtractor={(item) => item.name}
              style={styles.playersList}
              ListEmptyComponent={
                <Text style={styles.emptyText}>
                  {loading ? 'Buscando...' : 'No se encontraron jugadores'}
                </Text>
              }
            />
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default function AddMatchScreen() {
  const router = useRouter();
  const [matchType, setMatchType] = useState('single');
  const [currentUser] = useState('user'); // Temporal - después implementar auth real
  const [showNewPlayerModal, setShowNewPlayerModal] = useState(false);
  const [matchData, setMatchData] = useState<MatchData>({
    is_singles: true,
    match_type: 'single',
    player1_name: '',
    player2_name: '',
    team1_player1_name: '',
    team1_player2_name: '',
    team2_player1_name: '',
    team2_player2_name: '',
    player1_score: null,
    player2_score: null,
    team1_score: null,
    team2_score: null,
    winner: '',
    photo_base64: null,
    created_by: 'user',
  });
  const [loading, setLoading] = useState(false);

  const matchTypeOptions = [
    { label: 'Single', value: 'single' },
    { label: 'Doble', value: 'double' },
  ];

  const showImagePicker = () => {
    Alert.alert(
      'Seleccionar foto',
      'Elige una opción',
      [
        { text: 'Galería', onPress: pickImage },
        { text: 'Cámara', onPress: takePhoto },
        { text: 'Cancelar', style: 'cancel' },
      ]
    );
  };

  const pickImage = async () => {
    try {
      // Solicitar permisos para acceder a la galería
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (permissionResult.granted === false) {
        Alert.alert('Permisos requeridos', 'Se necesitan permisos para acceder a la galería de fotos');
        return;
      }

      // Abrir la galería
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const selectedImage = result.assets[0];
        if (selectedImage.base64) {
          setMatchData(prev => ({
            ...prev,
            photo_base64: selectedImage.base64
          }));
          Alert.alert('Éxito', 'Foto agregada correctamente');
        }
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Error al seleccionar la imagen');
    }
  };

  const takePhoto = async () => {
    try {
      // Solicitar permisos para la cámara
      const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
      
      if (permissionResult.granted === false) {
        Alert.alert('Permisos requeridos', 'Se necesitan permisos para acceder a la cámara');
        return;
      }

      // Abrir la cámara
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const capturedImage = result.assets[0];
        if (capturedImage.base64) {
          setMatchData(prev => ({
            ...prev,
            photo_base64: capturedImage.base64
          }));
          Alert.alert('Éxito', 'Foto capturada correctamente');
        }
      }
    } catch (error) {
      console.error('Error taking photo:', error);
      Alert.alert('Error', 'Error al capturar la foto');
    }
  };

  const handleMatchTypeChange = (newType: string) => {
    setMatchType(newType);
    setMatchData(prev => ({
      ...prev,
      match_type: newType,
      is_singles: newType === 'single',
      winner: '', // Reset winner when changing match type
    }));
  };

  const handlePlayerCreated = (playerName: string) => {
    // The modal handles the API call, we just need to refresh player lists
    Alert.alert('Éxito', `Jugador "${playerName}" registrado correctamente`);
  };

  const validateAndSubmit = async () => {
    // Validaciones básicas existentes
    if (matchType === 'single') {
      if (!matchData.player1_name.trim() || !matchData.player2_name.trim()) {
        Alert.alert('Error', 'Por favor selecciona ambos jugadores');
        return;
      }
      
      // NUEVA VALIDACIÓN: Un jugador no puede jugar contra sí mismo
      if (matchData.player1_name === matchData.player2_name) {
        Alert.alert('Error', 'Un jugador no puede jugar contra sí mismo');
        return;
      }
      
      if (matchData.player1_score === null || matchData.player2_score === null) {
        Alert.alert('Error', 'Por favor ingresa las puntuaciones');
        return;
      }
      if (matchData.player1_score < 0 || matchData.player2_score < 0) {
        Alert.alert('Error', 'Las puntuaciones no pueden ser negativas');
        return;
      }
    } else {
      // Validaciones para dobles
      if (!matchData.team1_player1_name.trim() || !matchData.team1_player2_name.trim() ||
          !matchData.team2_player1_name.trim() || !matchData.team2_player2_name.trim()) {
        Alert.alert('Error', 'Por favor selecciona todos los jugadores');
        return;
      }
      
      // NUEVA VALIDACIÓN: No puede haber jugadores repetidos en dobles
      const allPlayers = [
        matchData.team1_player1_name,
        matchData.team1_player2_name,
        matchData.team2_player1_name,
        matchData.team2_player2_name
      ];
      
      const uniquePlayers = new Set(allPlayers);
      if (uniquePlayers.size !== allPlayers.length) {
        Alert.alert('Error', 'No puede haber jugadores repetidos en un partido de dobles');
        return;
      }
      
      // Validación específica por equipos
      if (matchData.team1_player1_name === matchData.team1_player2_name) {
        Alert.alert('Error', 'Los jugadores del Equipo 1 no pueden ser los mismos');
        return;
      }
      
      if (matchData.team2_player1_name === matchData.team2_player2_name) {
        Alert.alert('Error', 'Los jugadores del Equipo 2 no pueden ser los mismos');
        return;
      }
      
      if (matchData.team1_score === null || matchData.team2_score === null) {
        Alert.alert('Error', 'Por favor ingresa las puntuaciones de ambos equipos');
        return;
      }
      if (matchData.team1_score < 0 || matchData.team2_score < 0) {
        Alert.alert('Error', 'Las puntuaciones no pueden ser negativas');
        return;
      }
    }

    setLoading(true);
    try {
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/matches`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(matchData),
      });

      if (response.ok) {
        Alert.alert('Éxito', '¡Partido registrado correctamente!', [
          { text: 'OK', onPress: () => router.back() }
        ]);
        // Reset form
        setMatchData({
          is_singles: matchType === 'single',
          match_type: matchType,
          player1_name: '',
          player2_name: '',
          team1_player1_name: '',
          team1_player2_name: '',
          team2_player1_name: '',
          team2_player2_name: '',
          player1_score: null,
          player2_score: null,
          team1_score: null,
          team2_score: null,
          winner: '',
          photo_base64: null,
          created_by: currentUser,
        });
      } else {
        const error = await response.json();
        Alert.alert('Error', error.detail || 'Error al registrar el partido');
      }
    } catch (error) {
      Alert.alert('Error', 'No se pudo conectar con el servidor');
      console.error('Error submitting match:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#007AFF" />
        </TouchableOpacity>
        <Text style={styles.title}>Registrar Nuevo Partido</Text>
        <View style={styles.placeholder} />
      </View>

      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardAvoid}
      >
        <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
          <View style={styles.content}>
            
            {/* Match Type Dropdown */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Tipo de Partido</Text>
              <View style={styles.dropdownContainer}>
                <Text style={styles.dropdownLabel}>Selecciona el tipo de partido:</Text>
                <View style={styles.dropdownOptions}>
                  {matchTypeOptions.map((option) => (
                    <TouchableOpacity
                      key={option.value}
                      style={[
                        styles.dropdownOption,
                        matchType === option.value && styles.selectedOption
                      ]}
                      onPress={() => handleMatchTypeChange(option.value)}
                    >
                      <Text style={[
                        styles.dropdownOptionText,
                        matchType === option.value && styles.selectedOptionText
                      ]}>
                        {option.label}
                      </Text>
                      {matchType === option.value && (
                        <Ionicons name="checkmark" size={20} color="#007AFF" />
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>

            {/* Singles Form */}
            {matchType === 'single' ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Jugadores</Text>
                
                <PlayerSelector
                  label="Jugador 1"
                  selectedPlayer={matchData.player1_name}
                  onPlayerSelect={(player) => {
                    setMatchData(prev => ({...prev, player1_name: player}));
                    // Validación inmediata para singles
                    if (matchData.player2_name && player === matchData.player2_name) {
                      Alert.alert('Error', 'Un jugador no puede jugar contra sí mismo');
                      return;
                    }
                  }}
                  onNewPlayer={() => setShowNewPlayerModal(true)}
                />

                <PlayerSelector
                  label="Jugador 2"
                  selectedPlayer={matchData.player2_name}
                  onPlayerSelect={(player) => {
                    if (matchData.player1_name && player === matchData.player1_name) {
                      Alert.alert('Error', 'Un jugador no puede jugar contra sí mismo');
                      return;
                    }
                    setMatchData(prev => ({...prev, player2_name: player}));
                  }}
                  onNewPlayer={() => setShowNewPlayerModal(true)}
                />
                
                <Text style={styles.sectionTitle}>Puntuaciones</Text>
                <View style={styles.scoreContainer}>
                  <View style={styles.scoreInput}>
                    <Text style={styles.scoreLabel}>
                      {matchData.player1_name || 'Jugador 1'}
                    </Text>
                    <TextInput
                      style={styles.scoreTextInput}
                      placeholder="0"
                      keyboardType="numeric"
                      value={matchData.player1_score?.toString() || ''}
                      onChangeText={(text) => setMatchData(prev => ({
                        ...prev, 
                        player1_score: text ? parseInt(text) : null
                      }))}
                    />
                  </View>
                  <View style={styles.scoreInput}>
                    <Text style={styles.scoreLabel}>
                      {matchData.player2_name || 'Jugador 2'}
                    </Text>
                    <TextInput
                      style={styles.scoreTextInput}
                      placeholder="0"
                      keyboardType="numeric"
                      value={matchData.player2_score?.toString() || ''}
                      onChangeText={(text) => setMatchData(prev => ({
                        ...prev, 
                        player2_score: text ? parseInt(text) : null
                      }))}
                    />
                  </View>
                </View>

                {/* Winner Selection for Singles */}
                {matchData.player1_name && matchData.player2_name && (
                  <View style={styles.winnerSection}>
                    <Text style={styles.sectionTitle}>Ganador</Text>
                    <View style={styles.winnerContainer}>
                      <TouchableOpacity
                        style={[
                          styles.winnerButton,
                          matchData.winner === matchData.player1_name && styles.selectedWinner
                        ]}
                        onPress={() => setMatchData(prev => ({...prev, winner: prev.player1_name}))}
                      >
                        <Text style={[
                          styles.winnerText,
                          matchData.winner === matchData.player1_name && styles.selectedWinnerText
                        ]}>
                          {matchData.player1_name}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.winnerButton,
                          matchData.winner === matchData.player2_name && styles.selectedWinner
                        ]}
                        onPress={() => setMatchData(prev => ({...prev, winner: prev.player2_name}))}
                      >
                        <Text style={[
                          styles.winnerText,
                          matchData.winner === matchData.player2_name && styles.selectedWinnerText
                        ]}>
                          {matchData.player2_name}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            ) : (
              /* Doubles Form */
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Equipo 1</Text>
                
                <PlayerSelector
                  label="Jugador 1 - Equipo 1"
                  selectedPlayer={matchData.team1_player1_name}
                  onPlayerSelect={(player) => 
                    setMatchData(prev => ({...prev, team1_player1_name: player}))
                  }
                  onNewPlayer={() => setShowNewPlayerModal(true)}
                />

                <PlayerSelector
                  label="Jugador 2 - Equipo 1"
                  selectedPlayer={matchData.team1_player2_name}
                  onPlayerSelect={(player) => 
                    setMatchData(prev => ({...prev, team1_player2_name: player}))
                  }
                  onNewPlayer={() => setShowNewPlayerModal(true)}
                />
                
                <Text style={styles.sectionTitle}>Equipo 2</Text>
                
                <PlayerSelector
                  label="Jugador 1 - Equipo 2"
                  selectedPlayer={matchData.team2_player1_name}
                  onPlayerSelect={(player) => 
                    setMatchData(prev => ({...prev, team2_player1_name: player}))
                  }
                  onNewPlayer={() => setShowNewPlayerModal(true)}
                />

                <PlayerSelector
                  label="Jugador 2 - Equipo 2"
                  selectedPlayer={matchData.team2_player2_name}
                  onPlayerSelect={(player) => 
                    setMatchData(prev => ({...prev, team2_player2_name: player}))
                  }
                  onNewPlayer={() => setShowNewPlayerModal(true)}
                />

                <Text style={styles.sectionTitle}>Puntuaciones</Text>
                <View style={styles.scoreContainer}>
                  <View style={styles.scoreInput}>
                    <Text style={styles.scoreLabel}>Equipo 1</Text>
                    <TextInput
                      style={styles.scoreTextInput}
                      placeholder="0"
                      keyboardType="numeric"
                      value={matchData.team1_score?.toString() || ''}
                      onChangeText={(text) => setMatchData(prev => ({
                        ...prev, 
                        team1_score: text ? parseInt(text) : null
                      }))}
                    />
                  </View>
                  <View style={styles.scoreInput}>
                    <Text style={styles.scoreLabel}>Equipo 2</Text>
                    <TextInput
                      style={styles.scoreTextInput}
                      placeholder="0"
                      keyboardType="numeric"
                      value={matchData.team2_score?.toString() || ''}
                      onChangeText={(text) => setMatchData(prev => ({
                        ...prev, 
                        team2_score: text ? parseInt(text) : null
                      }))}
                    />
                  </View>
                </View>

                {/* Winner Selection for Doubles */}
                {matchData.team1_player1_name && matchData.team2_player1_name && (
                  <View style={styles.winnerSection}>
                    <Text style={styles.sectionTitle}>Equipo Ganador</Text>
                    <View style={styles.winnerContainer}>
                      <TouchableOpacity
                        style={[
                          styles.winnerButton,
                          (matchData.winner === matchData.team1_player1_name || 
                           matchData.winner === matchData.team1_player2_name) && styles.selectedWinner
                        ]}
                        onPress={() => setMatchData(prev => ({...prev, winner: prev.team1_player1_name}))}
                      >
                        <Text style={[
                          styles.winnerText,
                          (matchData.winner === matchData.team1_player1_name || 
                           matchData.winner === matchData.team1_player2_name) && styles.selectedWinnerText
                        ]}>
                          Equipo 1
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.winnerButton,
                          (matchData.winner === matchData.team2_player1_name || 
                           matchData.winner === matchData.team2_player2_name) && styles.selectedWinner
                        ]}
                        onPress={() => setMatchData(prev => ({...prev, winner: prev.team2_player1_name}))}
                      >
                        <Text style={[
                          styles.winnerText,
                          (matchData.winner === matchData.team2_player1_name || 
                           matchData.winner === matchData.team2_player2_name) && styles.selectedWinnerText
                        ]}>
                          Equipo 2
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* Photo Section */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Foto del Partido (Opcional)</Text>
              <TouchableOpacity 
                style={styles.photoButton} 
                onPress={showImagePicker}
                activeOpacity={0.7}
              >
                <Ionicons name="camera" size={24} color="#007AFF" />
                <Text style={styles.photoButtonText}>
                  {matchData.photo_base64 ? 'Cambiar Foto' : 'Agregar Foto'}
                </Text>
              </TouchableOpacity>
              
              {matchData.photo_base64 && (
                <View style={styles.imagePreviewContainer}>
                  <Image
                    source={{ uri: `data:image/jpeg;base64,${matchData.photo_base64}` }}
                    style={styles.imagePreview}
                  />
                  <TouchableOpacity
                    style={styles.removeImageButton}
                    onPress={() => setMatchData(prev => ({...prev, photo_base64: null}))}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="close-circle" size={24} color="#ff3b30" />
                  </TouchableOpacity>
                </View>
              )}
            </View>

            <TouchableOpacity
              style={[styles.submitButton, loading && styles.submitButtonDisabled]}
              onPress={validateAndSubmit}
              disabled={loading}
            >
              <Text style={styles.submitButtonText}>
                {loading ? 'Registrando...' : 'Registrar Partido'}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Modales */}
      <NewPlayerModal
        visible={showNewPlayerModal}
        onClose={() => setShowNewPlayerModal(false)}
        onPlayerCreated={handlePlayerCreated}
      />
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
  keyboardAvoid: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 20,
  },
  section: {
    marginBottom: 20,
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
  
  // Dropdown Styles
  dropdownContainer: {
    marginBottom: 10,
  },
  dropdownLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 10,
  },
  dropdown: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    backgroundColor: '#fff',
  },
  dropdownText: {
    fontSize: 16,
    color: '#333',
  },
  dropdownOptions: {
    marginTop: 10,
  },
  dropdownOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    marginBottom: 5,
    backgroundColor: '#f8f9fa',
  },
  selectedOption: {
    backgroundColor: '#e3f2fd',
    borderWidth: 2,
    borderColor: '#007AFF',
  },
  dropdownOptionText: {
    fontSize: 16,
    color: '#333',
  },
  selectedOptionText: {
    color: '#007AFF',
    fontWeight: '600',
  },

  // Player Selector Styles
  playerSelectorContainer: {
    marginBottom: 15,
  },
  playerSelectorLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    marginBottom: 5,
  },
  playerSelectorButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    backgroundColor: '#fff',
  },
  playerSelectorButtonText: {
    fontSize: 16,
    color: '#333',
  },
  playerSelectorPlaceholder: {
    color: '#999',
  },

  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: 'white',
    borderRadius: 15,
    padding: 20,
    width: '90%',
    maxWidth: 400,
  },
  playerModalContent: {
    backgroundColor: 'white',
    borderRadius: 15,
    padding: 20,
    width: '90%',
    maxWidth: 400,
    maxHeight: '70%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 15,
    backgroundColor: '#fff',
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  modalButtonCancel: {
    flex: 0.45,
    padding: 15,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
    alignItems: 'center',
  },
  modalButtonCancelText: {
    color: '#666',
    fontSize: 16,
    fontWeight: '500',
  },
  modalButtonCreate: {
    flex: 0.45,
    padding: 15,
    borderRadius: 8,
    backgroundColor: '#007AFF',
    alignItems: 'center',
  },
  modalButtonDisabled: {
    backgroundColor: '#ccc',
  },
  modalButtonCreateText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },

  // Player List Styles
  newPlayerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#007AFF',
    borderStyle: 'dashed',
    marginBottom: 15,
  },
  newPlayerButtonText: {
    marginLeft: 8,
    fontSize: 16,
    color: '#007AFF',
    fontWeight: '500',
  },
  playersList: {
    maxHeight: 300,
  },
  playerItem: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  playerItemText: {
    fontSize: 16,
    color: '#333',
  },
  emptyText: {
    textAlign: 'center',
    color: '#999',
    fontSize: 16,
    paddingVertical: 20,
  },

  // Score Styles
  scoreContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  scoreInput: {
    flex: 0.48,
    alignItems: 'center',
  },
  scoreLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    marginBottom: 5,
    textAlign: 'center',
  },
  scoreTextInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 18,
    textAlign: 'center',
    backgroundColor: '#fff',
    width: '100%',
  },

  // Winner Styles
  winnerSection: {
    marginTop: 10,
  },
  winnerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  winnerButton: {
    flex: 0.48,
    padding: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#ddd',
    alignItems: 'center',
  },
  selectedWinner: {
    borderColor: '#007AFF',
    backgroundColor: '#007AFF',
  },
  winnerText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
  },
  selectedWinnerText: {
    color: 'white',
  },

  // Photo Styles
  photoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 15,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#007AFF',
    borderStyle: 'dashed',
    backgroundColor: 'transparent',
    zIndex: 1,
  },
  photoButtonText: {
    marginLeft: 10,
    fontSize: 16,
    color: '#007AFF',
    fontWeight: '500',
  },
  imagePreviewContainer: {
    marginTop: 15,
    position: 'relative',
    alignItems: 'center',
  },
  imagePreview: {
    width: 200,
    height: 150,
    borderRadius: 8,
    resizeMode: 'cover',
  },
  removeImageButton: {
    position: 'absolute',
    top: -10,
    right: 80,
    backgroundColor: 'white',
    borderRadius: 12,
  },

  // Submit Button
  submitButton: {
    backgroundColor: '#007AFF',
    padding: 18,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 40,
  },
  submitButtonDisabled: {
    backgroundColor: '#ccc',
  },
  submitButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
});