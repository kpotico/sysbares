import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

const EXPO_PUBLIC_BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface Player {
  id: string;
  name: string;
  alias: string;
  matches_played: number;
  matches_won: number;
  matches_lost: number;
  total_points: number;
  total_points_conceded: number;
  ranking_points: number;
}

interface PlayerStats {
  player: Player;
  recent_matches: any[];
  win_percentage: number;
  average_points_per_match: number;
  ranking_position: number;
  ranking_change: number;
}

export default function StatsScreen() {
  const router = useRouter();
  const [players, setPlayers] = useState<Player[]>([]);
  const [selectedPlayer, setSelectedPlayer] = useState<string>('');
  const [playerStats, setPlayerStats] = useState<PlayerStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const fetchPlayers = async () => {
    try {
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/players`);
      if (response.ok) {
        const data = await response.json();
        setPlayers(data);
        
        // Auto-select first player if none selected (using alias)
        if (!selectedPlayer && data.length > 0) {
          setSelectedPlayer(data[0].alias || data[0].name);
        }
      } else {
        console.error('Error fetching players:', response.status);
      }
    } catch (error) {
      console.error('Error fetching players:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchPlayerStats = async (playerName: string) => {
    if (!playerName) return;
    
    setStatsLoading(true);
    try {
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/players/${encodeURIComponent(playerName)}/stats`);
      if (response.ok) {
        const data = await response.json();
        setPlayerStats(data);
      } else {
        console.error('Error fetching player stats:', response.status);
        setPlayerStats(null);
      }
    } catch (error) {
      console.error('Error fetching player stats:', error);
      setPlayerStats(null);
    } finally {
      setStatsLoading(false);
    }
  };

  useEffect(() => {
    fetchPlayers();
  }, []);

  useEffect(() => {
    if (selectedPlayer) {
      fetchPlayerStats(selectedPlayer);
    }
  }, [selectedPlayer]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchPlayers();
    if (selectedPlayer) {
      await fetchPlayerStats(selectedPlayer);
    }
  }, [selectedPlayer]);

  const filteredPlayers = players.filter(player =>
    (player.alias && player.alias.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (player.name && player.name.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const renderPlayerItem = ({ item }: { item: Player }) => (
    <TouchableOpacity
      style={[
        styles.playerItem,
        selectedPlayer === (item.alias || item.name) && styles.selectedPlayerItem
      ]}
      onPress={() => setSelectedPlayer(item.alias || item.name)}
    >
      <View style={styles.playerInfo}>
        <Text style={[
          styles.playerName,
          selectedPlayer === (item.alias || item.name) && styles.selectedPlayerName
        ]}>
          {item.alias || item.name}
        </Text>
        <Text style={styles.playerQuickStats}>
          {item.matches_won}V - {item.matches_lost}D ({item.matches_played} partidos)
        </Text>
      </View>
      {selectedPlayer === (item.alias || item.name) && (
        <Ionicons name="checkmark-circle" size={24} color="#007AFF" />
      )}
    </TouchableOpacity>
  );

  const renderMatchHistoryItem = ({ item }: { item: any }) => {
    const isWinner = item.winner.includes(selectedPlayer);
    
    // Determine opponent and scores
    let opponentName = '';
    let playerScore = 0;
    let opponentScore = 0;
    
    if (item.is_singles) {
      opponentName = item.player1_name === selectedPlayer ? item.player2_name : item.player1_name;
      playerScore = item.player1_name === selectedPlayer ? item.player1_score : item.player2_score;
      opponentScore = item.player1_name === selectedPlayer ? item.player2_score : item.player1_score;
    } else {
      // For doubles, determine which team the selected player is on
      const isTeam1 = item.team1_player1_name === selectedPlayer || item.team1_player2_name === selectedPlayer;
      if (isTeam1) {
        opponentName = `${item.team2_player1_name} & ${item.team2_player2_name}`;
        playerScore = item.team1_score;
        opponentScore = item.team2_score;
      } else {
        opponentName = `${item.team1_player1_name} & ${item.team1_player2_name}`;
        playerScore = item.team2_score;
        opponentScore = item.team1_score;
      }
    }

    return (
      <View style={[
        styles.matchHistoryItem,
        isWinner ? styles.winMatch : styles.lossMatch
      ]}>
        <View style={styles.matchHeader}>
          <Text style={styles.resultText}>
            {isWinner ? 'VICTORIA' : 'DERROTA'}
          </Text>
          <Text style={styles.matchDate}>
            {new Date(item.date_played).toLocaleDateString('es-ES')}
          </Text>
        </View>
        
        <View style={styles.matchDetails}>
          <Text style={styles.opponentText}>vs {opponentName}</Text>
          <Text style={styles.scoreText}>
            {playerScore} - {opponentScore}
          </Text>
        </View>
        
        {item.is_singles ? (
          <Text style={styles.matchType}>Single</Text>
        ) : (
          <Text style={styles.matchType}>Dobles</Text>
        )}
      </View>
    );
  };

  const renderEmptyPlayerState = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="people-outline" size={64} color="#ccc" />
      <Text style={styles.emptyTitle}>No hay jugadores</Text>
      <Text style={styles.emptyText}>
        Registra algunos partidos para ver las estadísticas de los jugadores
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
          <Text style={styles.loadingText}>Cargando estadísticas...</Text>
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
        <Text style={styles.title}>Estadísticas</Text>
        <TouchableOpacity onPress={onRefresh} style={styles.refreshButton}>
          <Ionicons name="refresh" size={24} color="#007AFF" />
        </TouchableOpacity>
      </View>

      {players.length === 0 ? (
        renderEmptyPlayerState()
      ) : (
        <ScrollView style={styles.content}>
          {/* Player Selection */}
          <View style={styles.playerSelectionContainer}>
            <Text style={styles.sectionTitle}>Seleccionar Jugador</Text>
            
            <TextInput
              style={styles.searchInput}
              placeholder="Buscar jugador..."
              value={searchQuery}
              onChangeText={setSearchQuery}
            />

            <FlatList
              data={filteredPlayers}
              renderItem={renderPlayerItem}
              keyExtractor={(item) => item.id}
              style={styles.playerList}
              showsVerticalScrollIndicator={false}
              scrollEnabled={false}
            />
          </View>

          {/* Player Stats */}
          {selectedPlayer && (
            <View style={styles.statsContainer}>
              <Text style={styles.sectionTitle}>
                Estadísticas de {selectedPlayer}
              </Text>
              
              {statsLoading ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="large" color="#007AFF" />
                </View>
              ) : playerStats ? (
                <View>
                  {/* Summary Stats */}
                  <View style={styles.summaryStats}>
                    <View style={styles.statBox}>
                      <Text style={styles.statNumber}>{playerStats.player.matches_played}</Text>
                      <Text style={styles.statLabel}>Partidos</Text>
                    </View>
                    <View style={styles.statBox}>
                      <Text style={styles.statNumber}>{playerStats.player.matches_won}</Text>
                      <Text style={styles.statLabel}>Victorias</Text>
                    </View>
                    <View style={styles.statBox}>
                      <Text style={styles.statNumber}>{playerStats.player.matches_lost}</Text>
                      <Text style={styles.statLabel}>Derrotas</Text>
                    </View>
                    <View style={styles.statBox}>
                      <Text style={styles.statNumber}>{playerStats.win_percentage.toFixed(1)}%</Text>
                      <Text style={styles.statLabel}>Efectividad</Text>
                    </View>
                  </View>

                  {/* Additional Stats */}
                  <View style={styles.additionalStats}>
                    <View style={styles.additionalStatRow}>
                      <Text style={styles.additionalStatLabel}>Posición en Ranking:</Text>
                      <Text style={styles.additionalStatValue}>#{playerStats.ranking_position}</Text>
                    </View>
                    <View style={styles.additionalStatRow}>
                      <Text style={styles.additionalStatLabel}>Puntos de Ranking:</Text>
                      <Text style={styles.additionalStatValue}>{playerStats.player.ranking_points}</Text>
                    </View>
                    <View style={styles.additionalStatRow}>
                      <Text style={styles.additionalStatLabel}>Promedio puntos/partido:</Text>
                      <Text style={styles.additionalStatValue}>{playerStats.average_points_per_match.toFixed(1)}</Text>
                    </View>
                    <View style={styles.additionalStatRow}>
                      <Text style={styles.additionalStatLabel}>Total puntos anotados:</Text>
                      <Text style={styles.additionalStatValue}>{playerStats.player.total_points}</Text>
                    </View>
                    <View style={styles.additionalStatRow}>
                      <Text style={styles.additionalStatLabel}>Total puntos recibidos:</Text>
                      <Text style={styles.additionalStatValue}>{playerStats.player.total_points_conceded}</Text>
                    </View>
                  </View>

                  {/* Recent Matches */}
                  {playerStats.recent_matches.length > 0 && (
                    <View style={styles.recentMatchesContainer}>
                      <Text style={styles.sectionTitle}>Partidos Recientes</Text>
                      <FlatList
                        data={playerStats.recent_matches}
                        renderItem={renderMatchHistoryItem}
                        keyExtractor={(item) => item.id}
                        style={styles.matchHistoryList}
                        showsVerticalScrollIndicator={false}
                        scrollEnabled={false}
                      />
                    </View>
                  )}
                </View>
              ) : (
                <Text style={styles.errorText}>
                  Error al cargar las estadísticas del jugador
                </Text>
              )}
            </View>
          )}
        </ScrollView>
      )}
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 50,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  content: {
    flex: 1,
  },
  playerSelectionContainer: {
    backgroundColor: 'white',
    margin: 20,
    borderRadius: 10,
    padding: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  searchInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 10,
    fontSize: 14,
    marginBottom: 15,
    backgroundColor: '#f8f9fa',
  },
  playerList: {
    maxHeight: 200,
  },
  playerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
    backgroundColor: '#f8f9fa',
  },
  selectedPlayerItem: {
    backgroundColor: '#e3f2fd',
    borderWidth: 2,
    borderColor: '#007AFF',
  },
  playerInfo: {
    flex: 1,
  },
  playerName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  selectedPlayerName: {
    color: '#007AFF',
  },
  playerQuickStats: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  statsContainer: {
    marginHorizontal: 20,
    marginBottom: 20,
  },
  summaryStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 15,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statBox: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#007AFF',
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 5,
  },
  additionalStats: {
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 15,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  additionalStatRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  additionalStatLabel: {
    fontSize: 14,
    color: '#666',
  },
  additionalStatValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  recentMatchesContainer: {
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 15,
    marginBottom: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  matchHistoryList: {
    maxHeight: 300,
  },
  matchHistoryItem: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
  },
  winMatch: {
    backgroundColor: '#e8f5e8',
    borderColor: '#4caf50',
  },
  lossMatch: {
    backgroundColor: '#ffeaea',
    borderColor: '#f44336',
  },
  matchHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  resultText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#333',
  },
  matchDate: {
    fontSize: 12,
    color: '#666',
  },
  matchDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  opponentText: {
    fontSize: 14,
    color: '#333',
  },
  scoreText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#333',
  },
  matchType: {
    fontSize: 12,
    color: '#666',
    textAlign: 'right',
  },
  errorText: {
    fontSize: 16,
    color: '#f44336',
    textAlign: 'center',
    marginTop: 20,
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
});