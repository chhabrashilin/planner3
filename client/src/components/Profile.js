import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import './Profile.css';

function Profile() {
  const { user, logout, fetchUser } = useAuth();
  const [formData, setFormData] = useState({
    name: '',
    companyName: '',
    tagline: '',
    description: '',
    industry: '',
    stage: 'idea',
    city: '',
    country: '',
    skills: '',
    lookingFor: '',
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name || '',
        companyName: user.profile?.companyName || '',
        tagline: user.profile?.tagline || '',
        description: user.profile?.description || '',
        industry: user.profile?.industry?.join(', ') || '',
        stage: user.profile?.stage || 'idea',
        city: user.profile?.location?.city || '',
        country: user.profile?.location?.country || '',
        skills: user.profile?.skills?.join(', ') || '',
        lookingFor: user.profile?.lookingFor?.join(', ') || '',
      });
    }
  }, [user]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      const profile = {
        companyName: formData.companyName,
        tagline: formData.tagline,
        description: formData.description,
        industry: formData.industry.split(',').map(s => s.trim()).filter(s => s),
        stage: formData.stage,
        location: {
          city: formData.city,
          country: formData.country,
        },
        skills: formData.skills.split(',').map(s => s.trim()).filter(s => s),
        lookingFor: formData.lookingFor.split(',').map(s => s.trim()).filter(s => s),
      };

      await axios.put('/api/founders/profile', { profile });
      await fetchUser();
      setMessage('Profile updated successfully!');
      setTimeout(() => setMessage(''), 3000);
    } catch (error) {
      setMessage('Error updating profile: ' + (error.response?.data?.error || error.message));
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="profile-container">
      <div className="profile-header">
        <button onClick={() => navigate('/swipe')} className="back-button">
          ← Back
        </button>
        <h1 className="profile-title">Profile</h1>
        <button onClick={handleLogout} className="logout-button">
          Logout
        </button>
      </div>

      <div className="profile-card">
        {message && (
          <div className={`message ${message.includes('Error') ? 'error' : 'success'}`}>
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="profile-form">
          <div className="form-group">
            <label htmlFor="name">Name</label>
            <input
              type="text"
              id="name"
              name="name"
              value={formData.name}
              disabled
              className="disabled-input"
            />
          </div>

          <div className="form-group">
            <label htmlFor="companyName">Company Name</label>
            <input
              type="text"
              id="companyName"
              name="companyName"
              value={formData.companyName}
              onChange={handleChange}
              placeholder="My Startup Inc."
            />
          </div>

          <div className="form-group">
            <label htmlFor="tagline">Tagline</label>
            <input
              type="text"
              id="tagline"
              name="tagline"
              value={formData.tagline}
              onChange={handleChange}
              placeholder="Revolutionizing the future"
            />
          </div>

          <div className="form-group">
            <label htmlFor="description">Description</label>
            <textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleChange}
              rows="4"
              placeholder="Tell us about your startup..."
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="industry">Industry (comma-separated)</label>
              <input
                type="text"
                id="industry"
                name="industry"
                value={formData.industry}
                onChange={handleChange}
                placeholder="technology, saas"
              />
            </div>

            <div className="form-group">
              <label htmlFor="stage">Stage</label>
              <select
                id="stage"
                name="stage"
                value={formData.stage}
                onChange={handleChange}
              >
                <option value="idea">Idea</option>
                <option value="pre-seed">Pre-Seed</option>
                <option value="seed">Seed</option>
                <option value="series-a">Series A</option>
                <option value="series-b">Series B</option>
                <option value="series-c">Series C</option>
                <option value="growth">Growth</option>
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="city">City</label>
              <input
                type="text"
                id="city"
                name="city"
                value={formData.city}
                onChange={handleChange}
                placeholder="San Francisco"
              />
            </div>

            <div className="form-group">
              <label htmlFor="country">Country</label>
              <input
                type="text"
                id="country"
                name="country"
                value={formData.country}
                onChange={handleChange}
                placeholder="USA"
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="skills">Skills (comma-separated)</label>
            <input
              type="text"
              id="skills"
              name="skills"
              value={formData.skills}
              onChange={handleChange}
              placeholder="engineering, product, marketing"
            />
          </div>

          <div className="form-group">
            <label htmlFor="lookingFor">Looking For (comma-separated)</label>
            <input
              type="text"
              id="lookingFor"
              name="lookingFor"
              value={formData.lookingFor}
              onChange={handleChange}
              placeholder="co-founder, mentor, advisor"
            />
          </div>

          <button type="submit" className="save-button" disabled={loading}>
            {loading ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default Profile;

