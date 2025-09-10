import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

const EXPO_PUBLIC_BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface RankingEntry {
  player_alias: string;
  player_name: string;
  ranking_points: number;
  matches_played: number;
  matches_won: number;
  matches_lost: number;
  win_percentage: number;
  position: number;
  ranking_change: number;
}

export default function RankingScreen() {
  const router = useRouter();
  const [ranking, setRanking] = useState<RankingEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchRanking = async () => {
    try {
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/ranking`);
      if (response.ok) {
        const data = await response.json();
        setRanking(data);
      } else {
        console.error('Error fetching ranking:', response.status);
      }
    } catch (error) {
      console.error('Error fetching ranking:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchRanking();
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchRanking();
  }, []);

  const getRankingIcon = (position: number) => {
    switch (position) {
      case 1:
        return { name: 'trophy', color: '#FFD700' };
      case 2:
        return { name: 'medal', color: '#C0C0C0' };
      case 3:
        return { name: 'medal', color: '#CD7F32' };
      default:
        return { name: 'person', color: '#666' };
    }
  };

  const getRankingChangeIcon = (change: number) => {
    if (change > 0) {
      return { name: 'arrow-up', color: '#34c759' };
    } else if (change < 0) {
      return { name: 'arrow-down', color: '#ff3b30' };
    }
    return { name: 'remove', color: '#8e8e93' };
  };

  const renderRankingItem = ({ item }: { item: RankingEntry }) => {
    const rankingIcon = getRankingIcon(item.position);
    const changeIcon = getRankingChangeIcon(item.ranking_change);

    return (
      <View style={[
        styles.rankingItem,
        item.position <= 3 && styles.topThreeItem
      ]}>
        <View style={styles.positionContainer}>
          <Ionicons 
            name={rankingIcon.name as any} 
            size={24} 
            color={rankingIcon.color} 
          />
          <Text style={[
            styles.positionText,
            item.position <= 3 && styles.topThreeText
          ]}>
            #{item.position}
          </Text>
        </View>

        <View style={styles.playerInfo}>
          <Text style={styles.playerName}>{item.player_alias}</Text>
          <View style={styles.statsRow}>
            <Text style={styles.statText}>
              {item.ranking_points} pts
            </Text>
            <Text style={styles.statText}>
              {item.matches_won}V-{item.matches_lost}D
            </Text>
            <Text style={styles.statText}>
              {item.win_percentage.toFixed(1)}%
            </Text>
          </View>
        </View>

        <View style={styles.changeContainer}>
          <Ionicons 
            name={changeIcon.name as any} 
            size={20} 
            color={changeIcon.color} 
          />
          {item.ranking_change !== 0 && (
            <Text style={[
              styles.changeText,
              { color: changeIcon.color }
            ]}>
              {Math.abs(item.ranking_change)}
            </Text>
          )}
        </View>
      </View>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="trophy-outline" size={64} color="#ccc" />
      <Text style={styles.emptyTitle}>No hay ranking aún</Text>
      <Text style={styles.emptyText}>
        Registra algunos partidos para ver el ranking de jugadores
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
          <Text style={styles.loadingText}>Cargando ranking...</Text>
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
        <Text style={styles.title}>Ranking de Frontenis</Text>
        <TouchableOpacity onPress={onRefresh} style={styles.refreshButton}>
          <Ionicons name="refresh" size={24} color="#007AFF" />
        </TouchableOpacity>
      </View>

      {ranking.length === 0 ? (
        renderEmptyState()
      ) : (
        <FlatList
          data={ranking}
          renderItem={renderRankingItem}
          keyExtractor={(item) => item.player_name}
          contentContainerStyle={styles.listContainer}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          showsVerticalScrollIndicator={false}
        />
      )}

      <View style={styles.legend}>
        <Text style={styles.legendTitle}>Leyenda:</Text>
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <Ionicons name="arrow-up" size={16} color="#34c759" />
            <Text style={styles.legendText}>Subió</Text>
          </View>
          <View style={styles.legendItem}>
            <Ionicons name="arrow-down" size={16} color="#ff3b30" />
            <Text style={styles.legendText}>Bajó</Text>
          </View>
          <View style={styles.legendItem}>
            <Ionicons name="remove" size={16} color="#8e8e93" />
            <Text style={styles.legendText}>Sin cambio</Text>
          </View>
        </View>
      </View>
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
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  listContainer: {
    padding: 20,
  },
  rankingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 15,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  topThreeItem: {
    borderWidth: 2,
    borderColor: '#FFD700',
  },
  positionContainer: {
    alignItems: 'center',
    marginRight: 15,
    minWidth: 50,
  },
  positionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginTop: 5,
  },
  topThreeText: {
    color: '#FFD700',
    fontWeight: 'bold',
  },
  playerInfo: {
    flex: 1,
  },
  playerName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  changeContainer: {
    alignItems: 'center',
    minWidth: 30,
  },
  changeText: {
    fontSize: 12,
    fontWeight: 'bold',
    marginTop: 2,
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
  legend: {
    backgroundColor: 'white',
    padding: 15,
    margin: 20,
    borderRadius: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  legendTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  legendText: {
    marginLeft: 5,
    fontSize: 14,
    color: '#666',
  },
});