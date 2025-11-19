# FounderMatch - Tinder for Startup Founders

A beautiful, ML-based matching platform for startup founders to connect with each other. Built with React, Node.js, Express, and MongoDB.

## Features

- 🎯 **ML-Based Matching Algorithm**: Intelligent matching based on industry, stage, skills, location, and preferences
- 💫 **Beautiful Tinder-like UI**: Swipe cards with smooth animations
- 🔐 **Authentication**: Secure JWT-based authentication
- 💬 **Matches System**: View and manage your matches
- 👤 **Profile Management**: Complete profile customization
- 🎨 **Modern Design**: Gradient backgrounds, smooth animations, and responsive layout

## Tech Stack

### Backend
- Node.js & Express
- MongoDB with Mongoose
- JWT Authentication
- Socket.IO for real-time features
- Custom ML matching algorithm

### Frontend
- React 18
- React Router
- React Spring & Framer Motion for animations
- Axios for API calls
- Modern CSS with gradients and animations

## Installation

1. **Install dependencies:**
   ```bash
   npm run install-all
   ```

2. **Set up environment variables:**
   Create a `.env` file in the root directory:
   ```
   PORT=5000
   MONGODB_URI=mongodb://localhost:27017/founder-tinder
   JWT_SECRET=your-super-secret-jwt-key-change-in-production
   CLIENT_URL=http://localhost:3000
   ```

3. **Start MongoDB:**
   Make sure MongoDB is running on your system. If you don't have MongoDB installed, you can use MongoDB Atlas (cloud) or install it locally.

4. **Run the application:**
   ```bash
   npm run dev
   ```
   This will start both the backend server (port 5000) and frontend (port 3000).

## Usage

1. **Register/Login**: Create an account or login with existing credentials
2. **Complete Profile**: Add your startup details, skills, and what you're looking for
3. **Start Swiping**: Swipe right to like, left to pass
4. **View Matches**: See all your matches in the matches section
5. **Connect**: When you match, you can view their profile and connect!

## Matching Algorithm

The ML-based matching algorithm considers:
- **Industry Compatibility** (25%): Same or complementary industries score higher
- **Stage Alignment** (20%): Founders at similar stages match better
- **Skills Complementarity** (20%): Complementary skills score higher than duplicates
- **Location Proximity** (15%): Same city/country preferred but not required
- **Looking For Compatibility** (20%): Matching needs (co-founder, mentor, etc.)

## Project Structure

```
planner3/
├── server/
│   ├── index.js              # Express server
│   ├── models/
│   │   └── Founder.js        # Founder model
│   ├── routes/
│   │   ├── auth.js           # Authentication routes
│   │   ├── founders.js       # Founder routes
│   │   └── matches.js        # Match routes
│   ├── utils/
│   │   └── matchingAlgorithm.js  # ML matching logic
│   └── socket.js             # Socket.IO setup
├── client/
│   ├── src/
│   │   ├── components/       # React components
│   │   ├── context/          # Auth context
│   │   └── App.js            # Main app component
│   └── public/
└── package.json
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login
- `GET /api/auth/me` - Get current user

### Founders
- `GET /api/founders/discover` - Get potential matches
- `GET /api/founders/:id` - Get founder by ID
- `PUT /api/founders/profile` - Update profile

### Matches
- `POST /api/matches/like/:id` - Like a founder
- `POST /api/matches/dislike/:id` - Dislike a founder
- `GET /api/matches` - Get all matches

## Future Enhancements

- Real-time chat functionality
- Advanced filtering options
- Profile image upload
- Email notifications for matches
- Analytics dashboard
- Mobile app version

## License

MIT

