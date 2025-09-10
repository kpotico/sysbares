import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

const EXPO_PUBLIC_BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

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
  photo_base64?: string;
  date_played: string;
}

export default function HistoryScreen() {
  const router = useRouter();
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedMatch, setSelectedMatch] = useState<Match | null>(null);
  const [imageModalVisible, setImageModalVisible] = useState(false);

  const fetchMatches = async () => {
    try {
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/matches`);
      if (response.ok) {
        const data = await response.json();
        setMatches(data);
      } else {
        console.error('Error fetching matches:', response.status);
      }
    } catch (error) {
      console.error('Error fetching matches:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchMatches();
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchMatches();
  }, []);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getMatchParticipants = (match: Match) => {
    if (match.is_singles) {
      return {
        left: match.player1_name || '',
        right: match.player2_name || '',
        leftScore: match.player1_score || 0,
        rightScore: match.player2_score || 0,
      };
    } else {
      return {
        left: `${match.team1_player1_name} & ${match.team1_player2_name}`,
        right: `${match.team2_player1_name} & ${match.team2_player2_name}`,
        leftScore: match.team1_score || 0,
        rightScore: match.team2_score || 0,
      };
    }
  };

  const openImageModal = (match: Match) => {
    setSelectedMatch(match);
    setImageModalVisible(true);
  };

  const renderMatchItem = ({ item }: { item: Match }) => {
    const participants = getMatchParticipants(item);
    const isLeftWinner = item.is_singles 
      ? item.winner === item.player1_name
      : item.winner === item.team1_player1_name || item.winner === item.team1_player2_name;

    return (
      <View style={styles.matchItem}>
        <View style={styles.matchHeader}>
          <View style={styles.matchType}>
            <Ionicons 
              name={item.is_singles ? "person" : "people"} 
              size={16} 
              color="#007AFF" 
            />
            <Text style={styles.matchTypeText}>
              {item.is_singles ? 'Individual' : 'Dobles'}
            </Text>
          </View>
          <Text style={styles.matchDate}>
            {formatDate(item.date_played)}
          </Text>
        </View>

        <View style={styles.matchContent}>
          <View style={styles.participantsContainer}>
            {/* Left participant */}
            <View style={[
              styles.participantBox,
              isLeftWinner && styles.winnerBox
            ]}>
              <Text style={[
                styles.participantName,
                isLeftWinner && styles.winnerText
              ]}>
                {participants.left}
              </Text>
              <Text style={[
                styles.participantScore,
                isLeftWinner && styles.winnerScore
              ]}>
                {participants.leftScore}
              </Text>
              {isLeftWinner && (
                <Ionicons name="trophy" size={16} color="#FFD700" style={styles.trophyIcon} />
              )}
            </View>

            <View style={styles.vsContainer}>
              <Text style={styles.vsText}>VS</Text>
            </View>

            {/* Right participant */}
            <View style={[
              styles.participantBox,
              !isLeftWinner && styles.winnerBox
            ]}>
              <Text style={[
                styles.participantName,
                !isLeftWinner && styles.winnerText
              ]}>
                {participants.right}
              </Text>
              <Text style={[
                styles.participantScore,
                !isLeftWinner && styles.winnerScore
              ]}>
                {participants.rightScore}
              </Text>
              {!isLeftWinner && (
                <Ionicons name="trophy" size={16} color="#FFD700" style={styles.trophyIcon} />
              )}
            </View>
          </View>

          {/* Photo thumbnail */}
          {item.photo_base64 && (
            <TouchableOpacity 
              style={styles.photoThumbnailContainer}
              onPress={() => openImageModal(item)}
            >
              <Image
                source={{ uri: `data:image/jpeg;base64,${item.photo_base64}` }}
                style={styles.photoThumbnail}
              />
              <Ionicons name="expand" size={16} color="white" style={styles.expandIcon} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="time-outline" size={64} color="#ccc" />
      <Text style={styles.emptyTitle}>No hay partidos registrados</Text>
      <Text style={styles.emptyText}>
        Los partidos que registres aparecerán aquí en orden cronológico
      </Text>
      <TouchableOpacity 
        style={styles.addMatchButton}
        onPress={() => router.push('/add-match')}
      >
        <Text style={styles.addMatchButtonText}>Registrar Primer Partido</Text>
      </TouchableOpacity>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text style={styles.loadingText}>Cargando historial...</Text>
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
        <Text style={styles.title}>Historial de Partidos</Text>
        <TouchableOpacity onPress={onRefresh} style={styles.refreshButton}>
          <Ionicons name="refresh" size={24} color="#007AFF" />
        </TouchableOpacity>
      </View>

      {matches.length === 0 ? (
        renderEmptyState()
      ) : (
        <View style={styles.statsHeader}>
          <Text style={styles.totalMatches}>
            Total: {matches.length} partidos registrados
          </Text>
        </View>
      )}

      <FlatList
        data={matches}
        renderItem={renderMatchItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      />

      {/* Image Modal */}
      <Modal
        visible={imageModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setImageModalVisible(false)}
      >
        <View style={styles.modalContainer}>
          <TouchableOpacity 
            style={styles.modalBackground}
            onPress={() => setImageModalVisible(false)}
          >
            <View style={styles.modalContent}>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setImageModalVisible(false)}
              >
                <Ionicons name="close" size={30} color="white" />
              </TouchableOpacity>
              
              {selectedMatch?.photo_base64 && (
                <Image
                  source={{ uri: `data:image/jpeg;base64,${selectedMatch.photo_base64}` }}
                  style={styles.fullImage}
                  resizeMode="contain"
                />
              )}
              
              <View style={styles.modalInfo}>
                <Text style={styles.modalTitle}>
                  Foto del partido - {formatDate(selectedMatch?.date_played || '')}
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        </View>
      </Modal>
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
    justifyContent: 'space-between',
    alignItems: 'center',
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
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  refreshButton: {
    padding: 5,
  },
  statsHeader: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#f8f9fa',
  },
  totalMatches: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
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
  listContainer: {
    padding: 20,
  },
  matchItem: {
    backgroundColor: 'white',
    borderRadius: 12,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    overflow: 'hidden',
  },
  matchHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    backgroundColor: '#f8f9fa',
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  matchType: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  matchTypeText: {
    marginLeft: 5,
    fontSize: 14,
    fontWeight: '600',
    color: '#007AFF',
  },
  matchDate: {
    fontSize: 12,
    color: '#666',
  },
  matchContent: {
    padding: 15,
  },
  participantsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  participantBox: {
    flex: 1,
    alignItems: 'center',
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#f8f9fa',
    position: 'relative',
  },
  winnerBox: {
    backgroundColor: '#e8f5e8',
    borderWidth: 2,
    borderColor: '#4caf50',
  },
  participantName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
    marginBottom: 5,
  },
  winnerText: {
    color: '#2e7d32',
  },
  participantScore: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  winnerScore: {
    color: '#2e7d32',
  },
  trophyIcon: {
    position: 'absolute',
    top: 5,
    right: 5,
  },
  vsContainer: {
    paddingHorizontal: 15,
  },
  vsText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#666',
  },
  photoThumbnailContainer: {
    alignSelf: 'center',
    position: 'relative',
  },
  photoThumbnail: {
    width: 80,
    height: 60,
    borderRadius: 6,
    backgroundColor: '#f0f0f0',
  },
  expandIcon: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 8,
    padding: 2,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#666',
    marginTop: 20,
    marginBottom: 10,
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 30,
  },
  addMatchButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 25,
  },
  addMatchButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.9)',
  },
  modalBackground: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '90%',
    height: '80%',
    position: 'relative',
  },
  closeButton: {
    position: 'absolute',
    top: 20,
    right: 20,
    zIndex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 20,
    padding: 10,
  },
  fullImage: {
    width: '100%',
    height: '90%',
    borderRadius: 10,
  },
  modalInfo: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: 10,
    padding: 15,
  },
  modalTitle: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
});