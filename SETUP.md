# Quick Setup Guide

## Prerequisites

1. **Node.js** (v14 or higher)
2. **MongoDB** (local installation or MongoDB Atlas account)

## MongoDB Setup Options

### Option 1: Local MongoDB
1. Install MongoDB from [mongodb.com](https://www.mongodb.com/try/download/community)
2. Start MongoDB service:
   - Windows: MongoDB should start automatically as a service
   - Mac: `brew services start mongodb-community`
   - Linux: `sudo systemctl start mongod`

### Option 2: MongoDB Atlas (Cloud - Recommended for quick start)
1. Create a free account at [mongodb.com/cloud/atlas](https://www.mongodb.com/cloud/atlas)
2. Create a new cluster (free tier available)
3. Get your connection string
4. Update `.env` file with your MongoDB Atlas connection string

## Installation Steps

1. **Clone/Navigate to the project directory**

2. **Install all dependencies:**
   ```bash
   npm run install-all
   ```

3. **Create `.env` file:**
   ```bash
   # Copy the example file
   # Then edit with your MongoDB URI
   PORT=5000
   MONGODB_URI=mongodb://localhost:27017/founder-tinder
   # OR for MongoDB Atlas:
   # MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/founder-tinder
   JWT_SECRET=your-super-secret-jwt-key-change-in-production
   CLIENT_URL=http://localhost:3000
   ```

4. **Start the application:**
   ```bash
   npm run dev
   ```

5. **Open your browser:**
   Navigate to `http://localhost:3000`

## First Time Usage

1. **Register** a new account
2. **Complete your profile** with:
   - Company name and description
   - Industry and stage
   - Location
   - Skills
   - What you're looking for
3. **Start swiping** to find matches!

## Troubleshooting

### MongoDB Connection Error
- Make sure MongoDB is running (if using local)
- Check your connection string in `.env`
- For MongoDB Atlas, ensure your IP is whitelisted

### Port Already in Use
- Change `PORT` in `.env` file
- Or stop the process using port 5000/3000

### Module Not Found Errors
- Run `npm run install-all` again
- Delete `node_modules` folders and reinstall

## Development

- Backend runs on: `http://localhost:5000`
- Frontend runs on: `http://localhost:3000`
- API endpoints are prefixed with `/api`

