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

interface NewPlayerModalProps {
  visible: boolean;
  onClose: () => void;
  onPlayerCreated: (playerName: string) => void;
}

export default function AddMatchScreen() {
  const router = useRouter();
  const [isSingles, setIsSingles] = useState(true);
  const [matchData, setMatchData] = useState<MatchData>({
    is_singles: true,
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
  });
  const [loading, setLoading] = useState(false);

  const pickImage = async () => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    
    if (permissionResult.granted === false) {
      Alert.alert('Permiso requerido', 'Se necesita permiso para acceder a la galería');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      setMatchData(prev => ({
        ...prev,
        photo_base64: result.assets[0].base64!
      }));
    }
  };

  const takePhoto = async () => {
    const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
    
    if (permissionResult.granted === false) {
      Alert.alert('Permiso requerido', 'Se necesita permiso para acceder a la cámara');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      setMatchData(prev => ({
        ...prev,
        photo_base64: result.assets[0].base64!
      }));
    }
  };

  const showImagePicker = () => {
    Alert.alert(
      'Seleccionar foto',
      'Elige una opción',
      [
        { text: 'Cámara', onPress: takePhoto },
        { text: 'Galería', onPress: pickImage },
        { text: 'Cancelar', style: 'cancel' },
      ]
    );
  };

  const validateAndSubmit = async () => {
    if (isSingles) {
      if (!matchData.player1_name.trim() || !matchData.player2_name.trim()) {
        Alert.alert('Error', 'Por favor ingresa los nombres de ambos jugadores');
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
      if (!matchData.team1_player1_name.trim() || !matchData.team1_player2_name.trim() ||
          !matchData.team2_player1_name.trim() || !matchData.team2_player2_name.trim()) {
        Alert.alert('Error', 'Por favor ingresa los nombres de todos los jugadores');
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
          is_singles: isSingles,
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

  const updateMatchType = (newIsSingles: boolean) => {
    setIsSingles(newIsSingles);
    setMatchData(prev => ({
      ...prev,
      is_singles: newIsSingles,
      winner: '', // Reset winner when changing match type
    }));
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
            
            {/* Match Type Toggle */}
            <View style={styles.matchTypeContainer}>
              <Text style={styles.sectionTitle}>Tipo de Partido</Text>
              <View style={styles.switchContainer}>
                <Text style={styles.switchLabel}>Individual (1 vs 1)</Text>
                <Switch
                  value={isSingles}
                  onValueChange={updateMatchType}
                  trackColor={{false: '#767577', true: '#007AFF'}}
                  thumbColor={isSingles ? '#f4f3f4' : '#f4f3f4'}
                />
                <Text style={styles.switchLabel}>Dobles (2 vs 2)</Text>
              </View>
            </View>

            {/* Singles Form */}
            {isSingles ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Jugadores</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Nombre del Jugador 1"
                  value={matchData.player1_name}
                  onChangeText={(text) => setMatchData(prev => ({...prev, player1_name: text}))}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Nombre del Jugador 2"
                  value={matchData.player2_name}
                  onChangeText={(text) => setMatchData(prev => ({...prev, player2_name: text}))}
                />
                
                <Text style={styles.sectionTitle}>Puntuaciones</Text>
                <View style={styles.scoreContainer}>
                  <View style={styles.scoreInput}>
                    <Text style={styles.scoreLabel}>{matchData.player1_name || 'Jugador 1'}</Text>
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
                    <Text style={styles.scoreLabel}>{matchData.player2_name || 'Jugador 2'}</Text>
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
                  <View style={styles.section}>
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
                <TextInput
                  style={styles.input}
                  placeholder="Nombre del Jugador 1 - Equipo 1"
                  value={matchData.team1_player1_name}
                  onChangeText={(text) => setMatchData(prev => ({...prev, team1_player1_name: text}))}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Nombre del Jugador 2 - Equipo 1"
                  value={matchData.team1_player2_name}
                  onChangeText={(text) => setMatchData(prev => ({...prev, team1_player2_name: text}))}
                />
                
                <Text style={styles.sectionTitle}>Equipo 2</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Nombre del Jugador 1 - Equipo 2"
                  value={matchData.team2_player1_name}
                  onChangeText={(text) => setMatchData(prev => ({...prev, team2_player1_name: text}))}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Nombre del Jugador 2 - Equipo 2"
                  value={matchData.team2_player2_name}
                  onChangeText={(text) => setMatchData(prev => ({...prev, team2_player2_name: text}))}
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
                  <View style={styles.section}>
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
              <TouchableOpacity style={styles.photoButton} onPress={showImagePicker}>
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
    width: 34, // Same width as back button to center title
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
  matchTypeContainer: {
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
  switchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  switchLabel: {
    fontSize: 16,
    color: '#333',
    marginHorizontal: 10,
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
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 10,
    backgroundColor: '#fff',
  },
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
  photoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 15,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#007AFF',
    borderStyle: 'dashed',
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