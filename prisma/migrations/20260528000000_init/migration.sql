-- Enable pgvector
CREATE EXTENSION IF NOT EXISTS vector;

-- Prisma will create tables via migrate; this file ensures vector extension exists first.
