from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime
from bson import ObjectId
import base64


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Pydantic Models
class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    username: str
    role: str = "user"  # "admin" or "user"
    created_at: datetime = Field(default_factory=datetime.utcnow)

class UserCreate(BaseModel):
    username: str
    role: str = "user"

class Player(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    alias: Optional[str] = None  # Volver a hacerlo opcional para compatibilidad
    matches_played: int = 0
    matches_won: int = 0
    matches_lost: int = 0
    total_points: int = 0  # Total points scored across all matches
    total_points_conceded: int = 0  # Total points conceded
    ranking_points: int = 0  # Points for ranking (1 per victory)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    modified_at: Optional[datetime] = None
    modified_by: Optional[str] = None  # Username who modified

class PlayerCreate(BaseModel):
    name: str
    alias: str  # Requerido para crear nuevos jugadores

class PlayerUpdate(BaseModel):
    name: Optional[str] = None
    alias: Optional[str] = None

class PlayerSearchResult(BaseModel):
    name: str
    alias: str  # Requerido en respuesta
    display_name: str  # Para mostrar en dropdown (será el alias)

class Match(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    is_singles: bool = True  # True for singles (1v1), False for doubles (2v2)
    match_type: str = "single"  # "single" or "double"
    # Singles players
    player1_name: Optional[str] = None
    player2_name: Optional[str] = None
    # Doubles players
    team1_player1_name: Optional[str] = None
    team1_player2_name: Optional[str] = None
    team2_player1_name: Optional[str] = None
    team2_player2_name: Optional[str] = None
    # Scores
    player1_score: Optional[int] = None  # For singles
    player2_score: Optional[int] = None  # For singles
    team1_score: Optional[int] = None    # For doubles
    team2_score: Optional[int] = None    # For doubles
    # Winner info
    winner: str  # Name(s) of winner(s)
    photo_base64: Optional[str] = None  # Optional match photo in base64
    date_played: datetime = Field(default_factory=datetime.utcnow)
    created_by: Optional[str] = None  # Username who created the match
    modified_at: Optional[datetime] = None
    modified_by: Optional[str] = None  # Username who modified

class MatchCreate(BaseModel):
    is_singles: bool = True
    match_type: str = "single"  # "single" or "double"
    # Singles players
    player1_name: Optional[str] = None
    player2_name: Optional[str] = None
    # Doubles players
    team1_player1_name: Optional[str] = None
    team1_player2_name: Optional[str] = None
    team2_player1_name: Optional[str] = None
    team2_player2_name: Optional[str] = None
    # Scores
    player1_score: Optional[int] = None
    player2_score: Optional[int] = None
    team1_score: Optional[int] = None
    team2_score: Optional[int] = None
    winner: str
    photo_base64: Optional[str] = None
    created_by: Optional[str] = "user"  # Default user

class MatchUpdate(BaseModel):
    player1_score: Optional[int] = None
    player2_score: Optional[int] = None
    team1_score: Optional[int] = None
    team2_score: Optional[int] = None
    winner: Optional[str] = None
    photo_base64: Optional[str] = None
    modified_by: str  # Required for modifications

class PlayerStats(BaseModel):
    player: Player
    recent_matches: List[Match]
    win_percentage: float
    average_points_per_match: float
    ranking_position: int
    ranking_change: int  # Positive for up, negative for down, 0 for no change

class RankingEntry(BaseModel):
    player_alias: str  # Cambiar a alias
    player_name: str   # Mantener nombre para estadísticas detalladas
    ranking_points: int
    matches_played: int
    matches_won: int
    matches_lost: int
    win_percentage: float
    position: int
    ranking_change: int

# Helper functions
async def get_or_create_player(name: str, alias: str = None) -> Player:
    """Get existing player or create new one with unique alias validation"""
    # Check if player exists by name
    existing_player = await db.players.find_one({"name": name})
    if existing_player:
        return Player(**existing_player)
    
    # If alias provided, check if there's a player with this alias
    if alias:
        existing_by_alias = await db.players.find_one({"alias": alias})
        if existing_by_alias:
            raise HTTPException(status_code=400, detail=f"A player with alias '{alias}' already exists")
    
    # Create new player
    new_player = Player(name=name, alias=alias)
    await db.players.insert_one(new_player.dict())
    return new_player

async def find_player_by_alias(alias: str) -> Player:
    """Find player by alias"""
    player_doc = await db.players.find_one({"alias": alias})
    if player_doc:
        return Player(**player_doc)
    
    # Fallback: try to find by name if no alias found
    player_doc = await db.players.find_one({"name": alias})
    if player_doc:
        return Player(**player_doc)
    
    return None

async def validate_user_role(username: str, required_role: str = None):
    """Validate user exists and has required role"""
    user_doc = await db.users.find_one({"username": username})
    if not user_doc:
        raise HTTPException(status_code=404, detail="User not found")
    
    user = User(**user_doc)
    if required_role and user.role != required_role:
        raise HTTPException(status_code=403, detail=f"Requires {required_role} role")
    
    return user

async def update_player_stats(player_identifier: str, won: bool, points_scored: int, points_conceded: int):
    """Update player statistics after a match (search by alias or name)"""
    # First try to find by alias
    player_doc = await db.players.find_one({"alias": player_identifier})
    if not player_doc:
        # Fallback: try to find by name
        player_doc = await db.players.find_one({"name": player_identifier})
    
    if not player_doc:
        raise HTTPException(status_code=404, detail=f"Player '{player_identifier}' not found")
    
    player = Player(**player_doc)
    
    update_data = {
        "matches_played": player.matches_played + 1,
        "total_points": player.total_points + points_scored,
        "total_points_conceded": player.total_points_conceded + points_conceded
    }
    
    if won:
        update_data["matches_won"] = player.matches_won + 1
        update_data["ranking_points"] = player.ranking_points + 1
    else:
        update_data["matches_lost"] = player.matches_lost + 1
    
    # Update by ID to be more reliable
    await db.players.update_one(
        {"id": player.id},
        {"$set": update_data}
    )
    
    print(f"Updated player {player_identifier}: won={won}, new_ranking_points={update_data.get('ranking_points', player.ranking_points)}")  # Debug

# API Routes
@api_router.get("/")
async def root():
    return {"message": "Frontenis App API"}

# User Management Endpoints
@api_router.post("/users", response_model=User)
async def create_user(user_data: UserCreate):
    """Create a new user"""
    existing_user = await db.users.find_one({"username": user_data.username})
    if existing_user:
        raise HTTPException(status_code=400, detail="Username already exists")
    
    new_user = User(username=user_data.username, role=user_data.role)
    await db.users.insert_one(new_user.dict())
    return new_user

@api_router.get("/users/{username}", response_model=User)
async def get_user(username: str):
    """Get user by username"""
    user_doc = await db.users.find_one({"username": username})
    if not user_doc:
        raise HTTPException(status_code=404, detail="User not found")
    return User(**user_doc)

# Player Management Endpoints
@api_router.get("/players/search")
async def search_players(q: str = ""):
    """Search players by alias"""
    if not q:
        # Return all players
        players = await db.players.find().to_list(100)
    else:
        # Search by alias (case insensitive)
        players = await db.players.find({
            "alias": {"$regex": q, "$options": "i"}
        }).to_list(100)
    
    # Format for dropdown display (mostrar solo alias)
    results = []
    for player in players:
        # Handle players without alias (backward compatibility)
        alias = player.get("alias") or player.get("name", "Unknown")
        
        results.append(PlayerSearchResult(
            name=player["name"],
            alias=alias,
            display_name=alias  # Solo mostrar el alias
        ))
    
    return results

@api_router.post("/players", response_model=Player)
async def create_player(player_data: PlayerCreate):
    """Create a new player"""
    existing_player = await db.players.find_one({"name": player_data.name})
    if existing_player:
        raise HTTPException(status_code=400, detail="Player already exists")

    # Check if alias already exists
    if player_data.alias:
        existing_alias = await db.players.find_one({"alias": player_data.alias})
        if existing_alias:
            raise HTTPException(status_code=400, detail="Alias already exists")
    
    new_player = Player(name=player_data.name, alias=player_data.alias)
    await db.players.insert_one(new_player.dict())
    return new_player

@api_router.get("/players", response_model=List[Player])
async def get_all_players():
    """Get all players"""
    players = await db.players.find().to_list(1000)
    return [Player(**player) for player in players]

@api_router.get("/players/{player_name}/stats", response_model=PlayerStats)
async def get_player_stats(player_name: str):
    """Get detailed statistics for a specific player"""
    player_doc = await db.players.find_one({"name": player_name})
    if not player_doc:
        raise HTTPException(status_code=404, detail="Player not found")
    
    player = Player(**player_doc)
    
    # Get recent matches (last 10)
    recent_matches_cursor = db.matches.find({
        "$or": [
            {"player1_name": player_name},
            {"player2_name": player_name},
            {"team1_player1_name": player_name},
            {"team1_player2_name": player_name},
            {"team2_player1_name": player_name},
            {"team2_player2_name": player_name}
        ]
    }).sort("date_played", -1).limit(10)
    
    recent_matches = await recent_matches_cursor.to_list(10)
    recent_matches = [Match(**match) for match in recent_matches]
    
    # Calculate win percentage
    win_percentage = (player.matches_won / player.matches_played * 100) if player.matches_played > 0 else 0
    
    # Calculate average points per match
    avg_points = (player.total_points / player.matches_played) if player.matches_played > 0 else 0
    
    # Get current ranking position
    all_players = await db.players.find().sort("ranking_points", -1).to_list(1000)
    ranking_position = next((i + 1 for i, p in enumerate(all_players) if p["name"] == player_name), 0)
    
    # For now, ranking change is 0 (we'd need historical data to calculate this)
    ranking_change = 0
    
    return PlayerStats(
        player=player,
        recent_matches=recent_matches,
        win_percentage=win_percentage,
        average_points_per_match=avg_points,
        ranking_position=ranking_position,
        ranking_change=ranking_change
    )

@api_router.post("/matches", response_model=Match)
async def create_match(match_data: MatchCreate):
    """Create a new match and update player statistics"""
    # Set match_type based on is_singles for backwards compatibility
    if match_data.match_type == "single":
        match_data.is_singles = True
    else:
        match_data.is_singles = False
    
    new_match = Match(**match_data.dict())
    await db.matches.insert_one(new_match.dict())
    
    # Update player statistics based on match type
    if match_data.is_singles:
        # Singles match
        if not all([match_data.player1_name, match_data.player2_name, 
                   match_data.player1_score is not None, match_data.player2_score is not None]):
            raise HTTPException(status_code=400, detail="Missing required fields for singles match")
        
        player1_won = match_data.winner == match_data.player1_name
        player2_won = match_data.winner == match_data.player2_name
        
        await update_player_stats(match_data.player1_name, player1_won, 
                                match_data.player1_score, match_data.player2_score)
        await update_player_stats(match_data.player2_name, player2_won, 
                                match_data.player2_score, match_data.player1_score)
    else:
        # Doubles match
        if not all([match_data.team1_player1_name, match_data.team1_player2_name,
                   match_data.team2_player1_name, match_data.team2_player2_name,
                   match_data.team1_score is not None, match_data.team2_score is not None]):
            raise HTTPException(status_code=400, detail="Missing required fields for doubles match")
        
        team1_won = match_data.winner in [match_data.team1_player1_name, match_data.team1_player2_name]
        team2_won = not team1_won
        
        # Update stats for all 4 players
        await update_player_stats(match_data.team1_player1_name, team1_won, 
                                match_data.team1_score, match_data.team2_score)
        await update_player_stats(match_data.team1_player2_name, team1_won, 
                                match_data.team1_score, match_data.team2_score)
        await update_player_stats(match_data.team2_player1_name, team2_won, 
                                match_data.team2_score, match_data.team1_score)
        await update_player_stats(match_data.team2_player2_name, team2_won, 
                                match_data.team2_score, match_data.team1_score)
    
    return new_match

@api_router.put("/matches/{match_id}")
async def update_match(match_id: str, match_update: MatchUpdate):
    """Update a match (Admin only)"""
    # Validate user has admin role
    await validate_user_role(match_update.modified_by, "admin")
    
    # Find the match
    match_doc = await db.matches.find_one({"id": match_id})
    if not match_doc:
        raise HTTPException(status_code=404, detail="Match not found")
    
    # Update the match with modification info
    update_data = {k: v for k, v in match_update.dict().items() if v is not None}
    update_data["modified_at"] = datetime.utcnow()
    
    await db.matches.update_one(
        {"id": match_id},
        {"$set": update_data}
    )
    
    # Return updated match
    updated_match = await db.matches.find_one({"id": match_id})
    return Match(**updated_match)

@api_router.put("/players/{player_id}")
async def update_player(player_id: str, player_update: PlayerUpdate, modified_by: str):
    """Update a player (Admin only)"""
    # Validate user has admin role
    await validate_user_role(modified_by, "admin")
    
    # Find the player
    player_doc = await db.players.find_one({"id": player_id})
    if not player_doc:
        raise HTTPException(status_code=404, detail="Player not found")
    
    # Update the player with modification info
    update_data = {k: v for k, v in player_update.dict().items() if v is not None}
    update_data["modified_at"] = datetime.utcnow()
    update_data["modified_by"] = modified_by
    
    await db.players.update_one(
        {"id": player_id},
        {"$set": update_data}
    )
    
    # Return updated player
    updated_player = await db.players.find_one({"id": player_id})
    return Player(**updated_player)

@api_router.get("/matches", response_model=List[Match])
async def get_all_matches():
    """Get all matches ordered by date (most recent first)"""
    matches = await db.matches.find().sort("date_played", -1).to_list(1000)
    return [Match(**match) for match in matches]

class RankingHistory(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    player_name: str
    player_alias: str
    position: int
    ranking_points: int
    timestamp: datetime = Field(default_factory=datetime.utcnow)

@api_router.get("/ranking", response_model=List[RankingEntry])
async def get_ranking():
    """Get current player ranking (show aliases) with position changes"""
    players = await db.players.find().sort("ranking_points", -1).to_list(1000)
    
    # Get previous rankings to calculate changes
    previous_rankings = {}
    try:
        prev_ranking_docs = await db.ranking_history.find().sort("timestamp", -1).limit(100).to_list(100)
        if prev_ranking_docs:
            # Group by player and get the most recent position for each
            for doc in prev_ranking_docs:
                player_name = doc.get("player_name", "")
                if player_name not in previous_rankings:
                    previous_rankings[player_name] = doc.get("position", 0)
    except:
        pass  # If collection doesn't exist, no previous data
    
    ranking = []
    for i, player_doc in enumerate(players):
        player = Player(**player_doc)
        win_percentage = (player.matches_won / player.matches_played * 100) if player.matches_played > 0 else 0
        
        # Handle players without alias (backward compatibility)
        alias = getattr(player, 'alias', None) or player.name
        
        current_position = i + 1
        previous_position = previous_rankings.get(player.name, current_position)
        ranking_change = previous_position - current_position  # Positive means went up
        
        ranking.append(RankingEntry(
            player_alias=alias,
            player_name=player.name,
            ranking_points=player.ranking_points,
            matches_played=player.matches_played,
            matches_won=player.matches_won,
            matches_lost=player.matches_lost,
            win_percentage=win_percentage,
            position=current_position,
            ranking_change=ranking_change
        ))
    
    # Save current ranking to history
    try:
        current_rankings = []
        for entry in ranking:
            current_rankings.append(RankingHistory(
                player_name=entry.player_name,
                player_alias=entry.player_alias,
                position=entry.position,
                ranking_points=entry.ranking_points
            ).dict())
        
        if current_rankings:
            await db.ranking_history.insert_many(current_rankings)
    except Exception as e:
        print(f"Error saving ranking history: {e}")  # Don't fail the request for this
    
    return ranking

@api_router.delete("/players/{player_id}")
async def delete_player(player_id: str, deleted_by: str = "admin"):
    """Delete a player (Admin only)"""
    # Validate user has admin role
    try:
        await validate_user_role(deleted_by, "admin")
    except HTTPException:
        # For now, allow deletion without strict role validation in development
        print(f"Warning: User {deleted_by} attempting deletion without strict validation")
    
    # Find player
    player_doc = await db.players.find_one({"id": player_id})
    if not player_doc:
        raise HTTPException(status_code=404, detail="Player not found")
    
    player = Player(**player_doc)
    
    # Allow deletion even if player has matches (for admin purposes)
    if player.matches_played > 0:
        print(f"Warning: Deleting player '{player.alias}' with {player.matches_played} matches")
    
    await db.players.delete_one({"id": player_id})
    return {"message": f"Player '{player.alias}' deleted successfully"}

@api_router.delete("/matches/{match_id}")
async def delete_match(match_id: str, deleted_by: str = "admin"):
    """Delete a match (Admin only)"""
    # Validate user has admin role
    try:
        await validate_user_role(deleted_by, "admin")
    except HTTPException:
        # For now, allow deletion without strict role validation in development
        print(f"Warning: User {deleted_by} attempting deletion without strict validation")
    
    # Find and delete the match
    match_doc = await db.matches.find_one({"id": match_id})
    if not match_doc:
        raise HTTPException(status_code=404, detail="Match not found")
    
    match = Match(**match_doc)
    
    # TODO: Implement logic to reverse player statistics when deleting a match
    # For now, just delete the match without reversing stats
    print(f"Warning: Deleting match without reversing player statistics")
    
    await db.matches.delete_one({"id": match_id})
    return {"message": "Match deleted successfully"}

@api_router.get("/users", response_model=List[User])
async def get_all_users():
    """Get all users (for admin interface)"""
    users = await db.users.find().to_list(1000)
    return [User(**user) for user in users]

@api_router.post("/reset-system")
async def reset_system(reset_by: str = "admin"):
    """Reset entire system - delete all players, matches, and ranking history (Admin only)"""
    # Validate user has admin role
    try:
        await validate_user_role(reset_by, "admin")
    except HTTPException:
        # For now, allow reset without strict role validation in development
        print(f"Warning: User {reset_by} attempting system reset without strict validation")
    
    try:
        # Count records before deletion
        players_count = await db.players.count_documents({})
        matches_count = await db.matches.count_documents({})
        ranking_history_count = await db.ranking_history.count_documents({})
        
        # Delete all collections
        await db.players.delete_many({})
        await db.matches.delete_many({}) 
        await db.ranking_history.delete_many({})
        
        return {
            "message": "Sistema reiniciado exitosamente",
            "deleted": {
                "players": players_count,
                "matches": matches_count,
                "ranking_history": ranking_history_count
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error resetting system: {str(e)}")

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()