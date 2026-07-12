-- Extensions. gen_random_uuid() is built-in on PG13+; pgcrypto is belt-and-braces.
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
