from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import MongoClient
from src.config import settings

class MongoDB:
    client: AsyncIOMotorClient = None

async def connect_mongo():
    MongoDB.client = AsyncIOMotorClient(settings.mongodb_uri)

async def close_mongo():
    if MongoDB.client:
        MongoDB.client.close()

def get_mongo_db():
    return MongoDB.client["nexusquant"]

def get_sync_mongo_client():
    return MongoClient(settings.mongodb_uri)
