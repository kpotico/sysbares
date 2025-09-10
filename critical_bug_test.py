#!/usr/bin/env python3
"""
CRITICAL BUG VERIFICATION TESTING for Frontenis App
Testing specific bugs reported by user that are still not working:

1. Ranking arrows (green/red) - ranking_change values should not all be zero
2. Photo upload functionality - POST /api/matches with photo_base64 data
3. Delete players functionality - DELETE /api/players/{player_id} endpoint  
4. Delete matches functionality - DELETE /api/matches/{match_id} endpoint
5. Player display format - players should show both alias and name correctly
"""

import requests
import json
import base64
from datetime import datetime
import sys

# Get backend URL from frontend .env file
BACKEND_URL = "https://frontenis-scores.preview.emergentagent.com/api"

class CriticalBugTester:
    def __init__(self):
        self.base_url = BACKEND_URL
        self.session = requests.Session()
        self.test_results = []
        self.created_players = []
        self.created_matches = []
        
    def log_test(self, test_name, success, message, response_data=None):
        """Log test results"""
        status = "✅ WORKING" if success else "❌ STILL BROKEN"
        print(f"{status} {test_name}: {message}")
        self.test_results.append({
            "test": test_name,
            "success": success,
            "message": message,
            "response_data": response_data
        })
        
    def setup_test_data(self):
        """Create test players and matches for testing"""
        print("🔧 Setting up test data...")
        
        # Create test players with aliases
        test_players = [
            {"name": "TestPlayer1", "alias": "TP1"},
            {"name": "TestPlayer2", "alias": "TP2"}, 
            {"name": "TestPlayer3", "alias": "TP3"},
            {"name": "TestPlayer4", "alias": "TP4"}
        ]
        
        for player_data in test_players:
            try:
                response = self.session.post(f"{self.base_url}/players", json=player_data)
                if response.status_code == 200:
                    data = response.json()
                    self.created_players.append(data)
                    print(f"   Created player: {data['name']} ({data['alias']})")
                elif response.status_code == 400 and "already exists" in response.text:
                    # Player exists, get their data
                    all_players_response = self.session.get(f"{self.base_url}/players")
                    if all_players_response.status_code == 200:
                        all_players = all_players_response.json()
                        existing_player = next((p for p in all_players if p['name'] == player_data['name']), None)
                        if existing_player:
                            self.created_players.append(existing_player)
                            print(f"   Using existing player: {existing_player['name']} ({existing_player.get('alias', 'No alias')})")
            except Exception as e:
                print(f"   Error creating player {player_data['name']}: {e}")
        
        return len(self.created_players) >= 4
    
    def test_ranking_changes(self):
        """BUG 1: Test ranking_change values are not all zero"""
        print("\n🎯 TESTING BUG 1: Ranking arrows (ranking_change values)")
        
        try:
            # First, create some matches to generate ranking changes
            if len(self.created_players) >= 2:
                # Create a match to potentially change rankings
                match_data = {
                    "is_singles": True,
                    "player1_name": self.created_players[0]["name"],
                    "player2_name": self.created_players[1]["name"],
                    "player1_score": 21,
                    "player2_score": 15,
                    "winner": self.created_players[0]["name"]
                }
                
                match_response = self.session.post(f"{self.base_url}/matches", json=match_data)
                if match_response.status_code == 200:
                    match_data = match_response.json()
                    self.created_matches.append(match_data)
                    print(f"   Created test match: {self.created_players[0]['name']} beat {self.created_players[1]['name']}")
            
            # Now test the ranking endpoint
            response = self.session.get(f"{self.base_url}/ranking")
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list) and len(data) > 0:
                    # Check ranking_change values
                    ranking_changes = [entry.get('ranking_change', 0) for entry in data]
                    non_zero_changes = [change for change in ranking_changes if change != 0]
                    
                    print(f"   Found {len(data)} players in ranking")
                    print(f"   Ranking changes: {ranking_changes[:10]}...")  # Show first 10
                    print(f"   Non-zero changes: {len(non_zero_changes)} out of {len(ranking_changes)}")
                    
                    if len(non_zero_changes) > 0:
                        self.log_test("Ranking Changes", True, 
                                    f"Found {len(non_zero_changes)} players with non-zero ranking changes")
                        return True
                    else:
                        self.log_test("Ranking Changes", False, 
                                    "All ranking_change values are 0 - arrows won't show position changes")
                        return False
                else:
                    self.log_test("Ranking Changes", False, "Empty or invalid ranking response")
                    return False
            else:
                self.log_test("Ranking Changes", False, f"HTTP {response.status_code}: {response.text}")
                return False
        except Exception as e:
            self.log_test("Ranking Changes", False, f"Error: {str(e)}")
            return False
    
    def test_photo_upload(self):
        """BUG 2: Test photo upload functionality"""
        print("\n🎯 TESTING BUG 2: Photo upload functionality")
        
        if len(self.created_players) < 2:
            self.log_test("Photo Upload", False, "Not enough test players")
            return False
        
        try:
            # Create a sample base64 image (1x1 pixel PNG)
            sample_image_b64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
            
            match_data = {
                "is_singles": True,
                "player1_name": self.created_players[0]["name"],
                "player2_name": self.created_players[1]["name"],
                "player1_score": 18,
                "player2_score": 21,
                "winner": self.created_players[1]["name"],
                "photo_base64": sample_image_b64
            }
            
            response = self.session.post(f"{self.base_url}/matches", json=match_data)
            if response.status_code == 200:
                data = response.json()
                if data.get("photo_base64") == sample_image_b64:
                    self.created_matches.append(data)
                    self.log_test("Photo Upload", True, "Photo uploaded and stored correctly in base64 format")
                    return True
                else:
                    self.log_test("Photo Upload", False, "Photo not stored correctly or missing from response")
                    return False
            else:
                self.log_test("Photo Upload", False, f"HTTP {response.status_code}: {response.text}")
                return False
        except Exception as e:
            self.log_test("Photo Upload", False, f"Error: {str(e)}")
            return False
    
    def test_delete_players(self):
        """BUG 3: Test delete players functionality"""
        print("\n🎯 TESTING BUG 3: Delete players functionality")
        
        if len(self.created_players) == 0:
            self.log_test("Delete Players", False, "No test players to delete")
            return False
        
        try:
            # Try to delete the last created player
            player_to_delete = self.created_players[-1]
            player_id = player_to_delete["id"]
            
            response = self.session.delete(f"{self.base_url}/players/{player_id}?deleted_by=admin")
            if response.status_code == 200:
                data = response.json()
                if "deleted successfully" in data.get("message", "").lower():
                    # Verify player is actually deleted
                    verify_response = self.session.get(f"{self.base_url}/players")
                    if verify_response.status_code == 200:
                        remaining_players = verify_response.json()
                        deleted_player_exists = any(p["id"] == player_id for p in remaining_players)
                        
                        if not deleted_player_exists:
                            self.log_test("Delete Players", True, f"Player '{player_to_delete['alias']}' deleted successfully")
                            self.created_players.remove(player_to_delete)
                            return True
                        else:
                            self.log_test("Delete Players", False, "Player still exists after deletion")
                            return False
                    else:
                        self.log_test("Delete Players", False, "Could not verify deletion")
                        return False
                else:
                    self.log_test("Delete Players", False, f"Unexpected response: {data}")
                    return False
            else:
                self.log_test("Delete Players", False, f"HTTP {response.status_code}: {response.text}")
                return False
        except Exception as e:
            self.log_test("Delete Players", False, f"Error: {str(e)}")
            return False
    
    def test_delete_matches(self):
        """BUG 4: Test delete matches functionality"""
        print("\n🎯 TESTING BUG 4: Delete matches functionality")
        
        if len(self.created_matches) == 0:
            self.log_test("Delete Matches", False, "No test matches to delete")
            return False
        
        try:
            # Try to delete the last created match
            match_to_delete = self.created_matches[-1]
            match_id = match_to_delete["id"]
            
            response = self.session.delete(f"{self.base_url}/matches/{match_id}?deleted_by=admin")
            if response.status_code == 200:
                data = response.json()
                if "deleted successfully" in data.get("message", "").lower():
                    # Verify match is actually deleted
                    verify_response = self.session.get(f"{self.base_url}/matches")
                    if verify_response.status_code == 200:
                        remaining_matches = verify_response.json()
                        deleted_match_exists = any(m["id"] == match_id for m in remaining_matches)
                        
                        if not deleted_match_exists:
                            self.log_test("Delete Matches", True, "Match deleted successfully")
                            self.created_matches.remove(match_to_delete)
                            return True
                        else:
                            self.log_test("Delete Matches", False, "Match still exists after deletion")
                            return False
                    else:
                        self.log_test("Delete Matches", False, "Could not verify deletion")
                        return False
                else:
                    self.log_test("Delete Matches", False, f"Unexpected response: {data}")
                    return False
            else:
                self.log_test("Delete Matches", False, f"HTTP {response.status_code}: {response.text}")
                return False
        except Exception as e:
            self.log_test("Delete Matches", False, f"Error: {str(e)}")
            return False
    
    def test_player_display_format(self):
        """BUG 5: Test player display format (alias and name)"""
        print("\n🎯 TESTING BUG 5: Player display format (alias and name)")
        
        try:
            # Test player search endpoint
            response = self.session.get(f"{self.base_url}/players/search?q=")
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list) and len(data) > 0:
                    # Check if players have both alias and name
                    sample_players = data[:5]  # Check first 5 players
                    
                    all_have_required_fields = True
                    display_examples = []
                    
                    for player in sample_players:
                        has_name = "name" in player and player["name"]
                        has_alias = "alias" in player and player["alias"]
                        has_display_name = "display_name" in player and player["display_name"]
                        
                        if not (has_name and has_alias and has_display_name):
                            all_have_required_fields = False
                        
                        display_examples.append({
                            "name": player.get("name", "Missing"),
                            "alias": player.get("alias", "Missing"),
                            "display_name": player.get("display_name", "Missing")
                        })
                    
                    print(f"   Sample player display formats:")
                    for example in display_examples:
                        print(f"     Name: '{example['name']}', Alias: '{example['alias']}', Display: '{example['display_name']}'")
                    
                    if all_have_required_fields:
                        self.log_test("Player Display Format", True, 
                                    f"All players have proper name, alias, and display_name fields")
                        return True
                    else:
                        self.log_test("Player Display Format", False, 
                                    "Some players missing required display fields")
                        return False
                else:
                    self.log_test("Player Display Format", False, "No players found in search")
                    return False
            else:
                self.log_test("Player Display Format", False, f"HTTP {response.status_code}: {response.text}")
                return False
        except Exception as e:
            self.log_test("Player Display Format", False, f"Error: {str(e)}")
            return False
    
    def run_critical_bug_tests(self):
        """Run all critical bug tests"""
        print("🚨 CRITICAL BUG VERIFICATION TESTING")
        print("=" * 60)
        print("Testing specific bugs reported by user that are still not working")
        print(f"Backend URL: {self.base_url}")
        print("=" * 60)
        
        # Setup test data
        if not self.setup_test_data():
            print("❌ Failed to setup test data - some tests may not work properly")
        
        # Run all critical bug tests
        bug_results = []
        
        bug_results.append(("Ranking Changes (arrows)", self.test_ranking_changes()))
        bug_results.append(("Photo Upload", self.test_photo_upload()))
        bug_results.append(("Delete Players", self.test_delete_players()))
        bug_results.append(("Delete Matches", self.test_delete_matches()))
        bug_results.append(("Player Display Format", self.test_player_display_format()))
        
        # Summary
        print("\n" + "=" * 60)
        print("🚨 CRITICAL BUG TEST RESULTS")
        print("=" * 60)
        
        working_bugs = sum(1 for _, result in bug_results if result)
        total_bugs = len(bug_results)
        
        print(f"Total Critical Bugs Tested: {total_bugs}")
        print(f"Working: {working_bugs}")
        print(f"Still Broken: {total_bugs - working_bugs}")
        
        print("\n📋 DETAILED RESULTS:")
        for bug_name, is_working in bug_results:
            status = "✅ WORKING" if is_working else "❌ STILL BROKEN"
            print(f"  {status} {bug_name}")
        
        if total_bugs - working_bugs > 0:
            print("\n🚨 BUGS STILL BROKEN:")
            for result in self.test_results:
                if not result["success"]:
                    print(f"  • {result['test']}: {result['message']}")
        
        return working_bugs == total_bugs

if __name__ == "__main__":
    tester = CriticalBugTester()
    success = tester.run_critical_bug_tests()
    sys.exit(0 if success else 1)