import React from "react";
import "./LogoZane.scss";

export const LogoZane: React.FC<{ onClick?: () => void }> = ({ onClick }) => {
  return (
    <div className="zane-logo" onClick={onClick} role="button" aria-label="Zane">
      <span className="zane-logo__text">ZANE</span>
    </div>
  );
};

export default LogoZane;
