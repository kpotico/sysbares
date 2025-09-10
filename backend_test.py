#!/usr/bin/env python3
"""
Comprehensive Backend API Tests for Frontenis App
Tests all API endpoints with realistic Spanish player names and match scenarios
FOCUS: Testing critical bugs with alias handling and player search
"""

import requests
import json
import base64
from datetime import datetime
import sys

# Get backend URL from frontend .env file
BACKEND_URL = "https://frontenis-scores.preview.emergentagent.com/api"

class FrontenisAPITester:
    def __init__(self):
        self.base_url = BACKEND_URL
        self.session = requests.Session()
        self.test_results = []
        
    def log_test(self, test_name, success, message, response_data=None):
        """Log test results"""
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} {test_name}: {message}")
        self.test_results.append({
            "test": test_name,
            "success": success,
            "message": message,
            "response_data": response_data
        })
        
    def test_root_endpoint(self):
        """Test GET /api/ - Root endpoint"""
        try:
            response = self.session.get(f"{self.base_url}/")
            if response.status_code == 200:
                data = response.json()
                if "message" in data and "Frontenis" in data["message"]:
                    self.log_test("Root Endpoint", True, f"Root endpoint working: {data['message']}")
                    return True
                else:
                    self.log_test("Root Endpoint", False, f"Unexpected response format: {data}")
                    return False
            else:
                self.log_test("Root Endpoint", False, f"HTTP {response.status_code}: {response.text}")
                return False
        except Exception as e:
            self.log_test("Root Endpoint", False, f"Connection error: {str(e)}")
            return False
    
    def test_create_players(self):
        """Test POST /api/players - Create multiple test players"""
        test_players = [
            {"name": "Carlos Mendoza", "alias": "CarlosM"},
            {"name": "María García", "alias": "MariaG"}, 
            {"name": "José Rodríguez", "alias": "JoseR"},
            {"name": "Ana Martínez", "alias": "AnaM"},
            {"name": "Luis Fernández", "alias": "LuisF"},
            {"name": "Carmen López", "alias": "CarmenL"}
        ]
        
        created_players = []
        for player_data in test_players:
            try:
                response = self.session.post(f"{self.base_url}/players", json=player_data)
                
                if response.status_code == 200:
                    data = response.json()
                    if data.get("name") == player_data["name"] and "id" in data:
                        created_players.append(player_data["name"])
                        self.log_test(f"Create Player - {player_data['name']}", True, f"Player created successfully with alias: {data['alias']}")
                    else:
                        self.log_test(f"Create Player - {player_data['name']}", False, f"Invalid response format: {data}")
                elif response.status_code == 400 and "already exists" in response.text:
                    # Player already exists, that's fine for testing
                    created_players.append(player_data["name"])
                    self.log_test(f"Create Player - {player_data['name']}", True, "Player already exists (acceptable)")
                else:
                    self.log_test(f"Create Player - {player_data['name']}", False, f"HTTP {response.status_code}: {response.text}")
            except Exception as e:
                self.log_test(f"Create Player - {player_data['name']}", False, f"Error: {str(e)}")
        
        return len(created_players) >= 4  # Need at least 4 players for doubles matches
    
    def test_get_all_players(self):
        """Test GET /api/players - Get all players"""
        try:
            response = self.session.get(f"{self.base_url}/players")
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list) and len(data) > 0:
                    # Check if players have required fields
                    first_player = data[0]
                    required_fields = ["id", "name", "matches_played", "matches_won", "ranking_points"]
                    if all(field in first_player for field in required_fields):
                        self.log_test("Get All Players", True, f"Retrieved {len(data)} players successfully")
                        return True, data
                    else:
                        self.log_test("Get All Players", False, f"Missing required fields in player data: {first_player}")
                        return False, []
                else:
                    self.log_test("Get All Players", False, "No players found or invalid response format")
                    return False, []
            else:
                self.log_test("Get All Players", False, f"HTTP {response.status_code}: {response.text}")
                return False, []
        except Exception as e:
            self.log_test("Get All Players", False, f"Error: {str(e)}")
            return False, []
    
    def test_singles_match(self, players):
        """Test POST /api/matches - Create singles match"""
        if len(players) < 2:
            self.log_test("Singles Match", False, "Not enough players for singles match")
            return False
            
        try:
            # Create a singles match
            match_data = {
                "is_singles": True,
                "player1_name": players[0]["name"],
                "player2_name": players[1]["name"],
                "player1_score": 21,
                "player2_score": 18,
                "winner": players[0]["name"],
                "photo_base64": None
            }
            
            response = self.session.post(f"{self.base_url}/matches", json=match_data)
            if response.status_code == 200:
                data = response.json()
                if (data.get("is_singles") == True and 
                    data.get("player1_name") == players[0]["name"] and
                    data.get("winner") == players[0]["name"]):
                    self.log_test("Singles Match", True, f"Singles match created: {players[0]['name']} beat {players[1]['name']} 21-18")
                    return True
                else:
                    self.log_test("Singles Match", False, f"Invalid match data returned: {data}")
                    return False
            else:
                self.log_test("Singles Match", False, f"HTTP {response.status_code}: {response.text}")
                return False
        except Exception as e:
            self.log_test("Singles Match", False, f"Error: {str(e)}")
            return False
    
    def test_doubles_match(self, players):
        """Test POST /api/matches - Create doubles match"""
        if len(players) < 4:
            self.log_test("Doubles Match", False, "Not enough players for doubles match")
            return False
            
        try:
            # Create a doubles match
            match_data = {
                "is_singles": False,
                "match_type": "double",
                "team1_player1_name": players[0]["name"],
                "team1_player2_name": players[1]["name"],
                "team2_player1_name": players[2]["name"],
                "team2_player2_name": players[3]["name"],
                "team1_score": 21,
                "team2_score": 19,
                "winner": players[0]["name"],  # Team 1 wins
                "photo_base64": None
            }
            
            response = self.session.post(f"{self.base_url}/matches", json=match_data)
            if response.status_code == 200:
                data = response.json()
                if (data.get("is_singles") == False and 
                    data.get("team1_player1_name") == players[0]["name"] and
                    data.get("winner") == players[0]["name"]):
                    self.log_test("Doubles Match", True, f"Doubles match created: Team 1 ({players[0]['name']}, {players[1]['name']}) beat Team 2 21-19")
                    return True
                else:
                    self.log_test("Doubles Match", False, f"Invalid match data returned: {data}")
                    return False
            else:
                self.log_test("Doubles Match", False, f"HTTP {response.status_code}: {response.text}")
                return False
        except Exception as e:
            self.log_test("Doubles Match", False, f"Error: {str(e)}")
            return False
    
    def test_match_with_photo(self, players):
        """Test POST /api/matches - Create match with base64 photo"""
        if len(players) < 2:
            self.log_test("Match with Photo", False, "Not enough players for match")
            return False
            
        try:
            # Create a simple base64 encoded image (1x1 pixel PNG)
            sample_image_b64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
            
            match_data = {
                "is_singles": True,
                "player1_name": players[0]["name"],
                "player2_name": players[1]["name"],
                "player1_score": 15,
                "player2_score": 21,
                "winner": players[1]["name"],
                "photo_base64": sample_image_b64
            }
            
            response = self.session.post(f"{self.base_url}/matches", json=match_data)
            if response.status_code == 200:
                data = response.json()
                if data.get("photo_base64") == sample_image_b64:
                    self.log_test("Match with Photo", True, "Match with photo created successfully")
                    return True
                else:
                    self.log_test("Match with Photo", False, "Photo not stored correctly")
                    return False
            else:
                self.log_test("Match with Photo", False, f"HTTP {response.status_code}: {response.text}")
                return False
        except Exception as e:
            self.log_test("Match with Photo", False, f"Error: {str(e)}")
            return False
    
    def test_get_all_matches(self):
        """Test GET /api/matches - Get all matches"""
        try:
            response = self.session.get(f"{self.base_url}/matches")
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list):
                    if len(data) > 0:
                        # Check if matches have required fields
                        first_match = data[0]
                        required_fields = ["id", "is_singles", "winner", "date_played"]
                        if all(field in first_match for field in required_fields):
                            self.log_test("Get All Matches", True, f"Retrieved {len(data)} matches successfully")
                            return True, data
                        else:
                            self.log_test("Get All Matches", False, f"Missing required fields in match data: {first_match}")
                            return False, []
                    else:
                        self.log_test("Get All Matches", True, "No matches found (empty list is valid)")
                        return True, []
                else:
                    self.log_test("Get All Matches", False, "Invalid response format - expected list")
                    return False, []
            else:
                self.log_test("Get All Matches", False, f"HTTP {response.status_code}: {response.text}")
                return False, []
        except Exception as e:
            self.log_test("Get All Matches", False, f"Error: {str(e)}")
            return False, []
    
    def test_player_stats(self, player_name):
        """Test GET /api/players/{player_name}/stats - Get player statistics"""
        try:
            response = self.session.get(f"{self.base_url}/players/{player_name}/stats")
            if response.status_code == 200:
                data = response.json()
                required_fields = ["player", "recent_matches", "win_percentage", "ranking_position"]
                if all(field in data for field in required_fields):
                    player_data = data["player"]
                    if player_data.get("name") == player_name:
                        self.log_test(f"Player Stats - {player_name}", True, 
                                    f"Stats retrieved: {data['win_percentage']:.1f}% win rate, position #{data['ranking_position']}")
                        return True
                    else:
                        self.log_test(f"Player Stats - {player_name}", False, "Player name mismatch in response")
                        return False
                else:
                    self.log_test(f"Player Stats - {player_name}", False, f"Missing required fields: {data}")
                    return False
            elif response.status_code == 404:
                self.log_test(f"Player Stats - {player_name}", False, "Player not found")
                return False
            else:
                self.log_test(f"Player Stats - {player_name}", False, f"HTTP {response.status_code}: {response.text}")
                return False
        except Exception as e:
            self.log_test(f"Player Stats - {player_name}", False, f"Error: {str(e)}")
            return False
    
    def test_ranking(self):
        """Test GET /api/ranking - Get player ranking"""
        try:
            response = self.session.get(f"{self.base_url}/ranking")
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list):
                    if len(data) > 0:
                        # Check if ranking entries have required fields
                        first_entry = data[0]
                        required_fields = ["player_name", "ranking_points", "position", "win_percentage"]
                        if all(field in first_entry for field in required_fields):
                            # Verify ranking is sorted by points (descending)
                            is_sorted = all(data[i]["ranking_points"] >= data[i+1]["ranking_points"] 
                                          for i in range(len(data)-1))
                            if is_sorted:
                                self.log_test("Ranking", True, f"Ranking retrieved with {len(data)} players, properly sorted")
                                return True, data
                            else:
                                self.log_test("Ranking", False, "Ranking not properly sorted by points")
                                return False, []
                        else:
                            self.log_test("Ranking", False, f"Missing required fields in ranking: {first_entry}")
                            return False, []
                    else:
                        self.log_test("Ranking", True, "Empty ranking (valid if no players)")
                        return True, []
                else:
                    self.log_test("Ranking", False, "Invalid response format - expected list")
                    return False, []
            else:
                self.log_test("Ranking", False, f"HTTP {response.status_code}: {response.text}")
                return False, []
        except Exception as e:
            self.log_test("Ranking", False, f"Error: {str(e)}")
            return False, []
    
    def test_critical_alias_bugs(self):
        """Test critical bugs related to alias handling"""
        print("\n🚨 TESTING CRITICAL ALIAS BUGS")
        print("=" * 50)
        
        # Test 1: Player Search with mixed alias data
        try:
            response = self.session.get(f"{self.base_url}/players/search?q=")
            if response.status_code == 200:
                data = response.json()
                self.log_test("Player Search - Empty Query", True, f"Search returned {len(data)} players without 500 error")
            else:
                self.log_test("Player Search - Empty Query", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Player Search - Empty Query", False, f"Error: {str(e)}")
        
        # Test 2: Player Search with specific query
        try:
            response = self.session.get(f"{self.base_url}/players/search?q=Carlos")
            if response.status_code == 200:
                data = response.json()
                self.log_test("Player Search - Specific Query", True, f"Search for 'Carlos' returned {len(data)} results")
            else:
                self.log_test("Player Search - Specific Query", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Player Search - Specific Query", False, f"Error: {str(e)}")
        
        # Test 3: Player Registration with alias
        try:
            test_player = {
                "name": "Test Player Alias",
                "alias": "TestAlias"
            }
            response = self.session.post(f"{self.base_url}/players", json=test_player)
            if response.status_code == 200:
                data = response.json()
                self.log_test("Player Registration - With Alias", True, f"Player created with alias: {data.get('alias')}")
            else:
                self.log_test("Player Registration - With Alias", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Player Registration - With Alias", False, f"Error: {str(e)}")
        
        # Test 4: Player Registration without alias (should fail for new players)
        try:
            test_player = {
                "name": "Test Player No Alias"
            }
            response = self.session.post(f"{self.base_url}/players", json=test_player)
            if response.status_code == 422:  # Validation error expected
                self.log_test("Player Registration - Without Alias", True, "Correctly rejected player without alias")
            elif response.status_code == 200:
                self.log_test("Player Registration - Without Alias", False, "Should require alias for new players")
            else:
                self.log_test("Player Registration - Without Alias", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Player Registration - Without Alias", False, f"Error: {str(e)}")
        
        # Test 5: Ranking endpoint with mixed alias data
        try:
            response = self.session.get(f"{self.base_url}/ranking")
            if response.status_code == 200:
                data = response.json()
                self.log_test("Ranking - Mixed Alias Data", True, f"Ranking returned {len(data)} players without 500 error")
                # Check if all entries have proper alias handling
                for entry in data[:3]:  # Check first 3 entries
                    if 'player_alias' not in entry or entry['player_alias'] is None:
                        self.log_test("Ranking - Alias Field Check", False, f"Entry missing proper alias: {entry}")
                        break
                else:
                    self.log_test("Ranking - Alias Field Check", True, "All ranking entries have proper alias fields")
            else:
                self.log_test("Ranking - Mixed Alias Data", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Ranking - Mixed Alias Data", False, f"Error: {str(e)}")
        
        # Test 6: Get all players to check data consistency
        try:
            response = self.session.get(f"{self.base_url}/players")
            if response.status_code == 200:
                data = response.json()
                players_with_null_alias = [p for p in data if p.get('alias') is None]
                players_with_alias = [p for p in data if p.get('alias') is not None]
                
                self.log_test("Players Data Check", True, 
                            f"Found {len(players_with_null_alias)} players with null alias, {len(players_with_alias)} with alias")
                
                # Log some examples for debugging
                if players_with_null_alias:
                    print(f"   Example player with null alias: {players_with_null_alias[0]['name']}")
                if players_with_alias:
                    print(f"   Example player with alias: {players_with_alias[0]['name']} -> {players_with_alias[0]['alias']}")
                    
            else:
                self.log_test("Players Data Check", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Players Data Check", False, f"Error: {str(e)}")

    def test_error_handling(self):
        """Test API error handling"""
        error_tests = []
        
        # Test invalid player creation (empty name)
        try:
            response = self.session.post(f"{self.base_url}/players", json={"name": ""})
            if response.status_code >= 400:
                error_tests.append(("Empty player name", True, "Correctly rejected empty name"))
            else:
                error_tests.append(("Empty player name", False, "Should reject empty name"))
        except:
            error_tests.append(("Empty player name", False, "Request failed"))
        
        # Test invalid match (missing required fields)
        try:
            response = self.session.post(f"{self.base_url}/matches", json={"is_singles": True})
            if response.status_code >= 400:
                error_tests.append(("Incomplete match data", True, "Correctly rejected incomplete match"))
            else:
                error_tests.append(("Incomplete match data", False, "Should reject incomplete match"))
        except:
            error_tests.append(("Incomplete match data", False, "Request failed"))
        
        # Test non-existent player stats
        try:
            response = self.session.get(f"{self.base_url}/players/NonExistentPlayer/stats")
            if response.status_code == 404:
                error_tests.append(("Non-existent player stats", True, "Correctly returned 404"))
            else:
                error_tests.append(("Non-existent player stats", False, f"Expected 404, got {response.status_code}"))
        except:
            error_tests.append(("Non-existent player stats", False, "Request failed"))
        
        # Log all error handling tests
        for test_name, success, message in error_tests:
            self.log_test(f"Error Handling - {test_name}", success, message)
        
        return all(result[1] for result in error_tests)
    
    def run_all_tests(self):
        """Run comprehensive API tests"""
        print(f"🏸 Starting Frontenis API Tests")
        print(f"Backend URL: {self.base_url}")
        print("=" * 60)
        
        # Test 1: Root endpoint
        if not self.test_root_endpoint():
            print("❌ Root endpoint failed - stopping tests")
            return False
        
        # CRITICAL: Test alias bugs first
        self.test_critical_alias_bugs()
        
        # Test 2: Create players
        if not self.test_create_players():
            print("❌ Player creation failed - stopping tests")
            return False
        
        # Test 3: Get all players
        success, players = self.test_get_all_players()
        if not success:
            print("❌ Get players failed - stopping tests")
            return False
        
        # Test 4: Create matches
        self.test_singles_match(players)
        self.test_doubles_match(players)
        self.test_match_with_photo(players)
        
        # Test 5: Get all matches
        self.test_get_all_matches()
        
        # Test 6: Player statistics
        if players:
            self.test_player_stats(players[0]["name"])
        
        # Test 7: Ranking
        self.test_ranking()
        
        # Test 8: Error handling
        self.test_error_handling()
        
        # Summary
        print("\n" + "=" * 60)
        print("📊 TEST SUMMARY")
        print("=" * 60)
        
        passed = sum(1 for result in self.test_results if result["success"])
        total = len(self.test_results)
        
        print(f"Total Tests: {total}")
        print(f"Passed: {passed}")
        print(f"Failed: {total - passed}")
        print(f"Success Rate: {(passed/total*100):.1f}%")
        
        if total - passed > 0:
            print("\n❌ FAILED TESTS:")
            for result in self.test_results:
                if not result["success"]:
                    print(f"  • {result['test']}: {result['message']}")
        
        return passed == total

if __name__ == "__main__":
    tester = FrontenisAPITester()
    success = tester.run_all_tests()
    sys.exit(0 if success else 1)