import React, { useState } from 'react';
import { useSpring, animated } from 'react-spring';
import { useDrag } from '@use-gesture/react';
import './SwipeCard.css';

function SwipeCard({ founder, onSwipe, isActive }) {
  const [gone] = useState(() => new Set());

  const [props, api] = useSpring(() => ({
    x: 0,
    y: 0,
    rot: 0,
    scale: isActive ? 1 : 0.95,
    display: 'block',
  }));

  const bind = useDrag(({ down, movement: [mx, my], direction: [xDir], velocity }) => {
    const trigger = velocity > 0.2;
    const dir = xDir < 0 ? -1 : 1;

    if (!down && trigger) {
      gone.add(founder._id);
      onSwipe(dir === 1 ? 'right' : 'left');
    }

    api.start({
      x: down ? mx : 0,
      y: down ? my : 0,
      rot: mx / 100 + (isActive ? 0 : 0),
      scale: down ? 1.1 : isActive ? 1 : 0.95,
      immediate: down,
    });
  });

  if (gone.has(founder._id)) {
    return null;
  }

  return (
    <animated.div
      className="swipe-card"
      style={{
        ...props,
        transform: props.x.to((x) => 
          `translate3d(${x}px, ${props.y.get()}px, 0) rotate(${props.rot.get()}deg) scale(${props.scale.get()})`
        ),
        opacity: props.x.to((x) => {
          const absX = Math.abs(x);
          return absX > 200 ? 0 : 1 - absX / 200;
        }),
      }}
      {...bind()}
    >
      <div className="card-content">
        <div className="card-image">
          {founder.profile?.profileImage ? (
            <img src={founder.profile.profileImage} alt={founder.name} />
          ) : (
            <div className="card-image-placeholder">
              <span>{founder.name.charAt(0).toUpperCase()}</span>
            </div>
          )}
        </div>

        <div className="card-info">
          <h2 className="card-name">{founder.name}</h2>
          {founder.profile?.companyName && (
            <p className="card-company">{founder.profile.companyName}</p>
          )}
          {founder.profile?.tagline && (
            <p className="card-tagline">{founder.profile.tagline}</p>
          )}

          {founder.profile?.description && (
            <p className="card-description">{founder.profile.description}</p>
          )}

          <div className="card-tags">
            {founder.profile?.stage && (
              <span className="tag tag-stage">{founder.profile.stage}</span>
            )}
            {founder.profile?.industry?.slice(0, 2).map((ind, i) => (
              <span key={i} className="tag tag-industry">{ind}</span>
            ))}
          </div>

          {founder.profile?.location?.city && (
            <div className="card-location">
              📍 {founder.profile.location.city}
              {founder.profile.location.country && `, ${founder.profile.location.country}`}
            </div>
          )}

          {founder.profile?.skills && founder.profile.skills.length > 0 && (
            <div className="card-skills">
              <strong>Skills:</strong> {founder.profile.skills.slice(0, 3).join(', ')}
            </div>
          )}

          {founder.profile?.lookingFor && founder.profile.lookingFor.length > 0 && (
            <div className="card-looking-for">
              <strong>Looking for:</strong> {founder.profile.lookingFor.join(', ')}
            </div>
          )}
        </div>
      </div>
    </animated.div>
  );
}

export default SwipeCard;

