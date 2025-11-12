-- Database: mops_project

-- DROP DATABASE IF EXISTS mops_project;

CREATE DATABASE mops_project
    WITH
    OWNER = postgres
    ENCODING = 'UTF8'
    LC_COLLATE = 'English_Europe.1252'
    LC_CTYPE = 'English_Europe.1252'
    LOCALE_PROVIDER = 'libc'
    TABLESPACE = pg_default
    TEMPLATE = template0
    CONNECTION LIMIT = -1
    IS_TEMPLATE = False;

CREATE ROLE mops_user WITH
    LOGIN
    PASSWORD '1234';
    
GRANT ALL PRIVILEGES ON DATABASE mops_project TO mops_user;
GRANT ALL PRIVILEGES ON SCHEMA public TO mops_user;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO mops_user;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO mops_user;