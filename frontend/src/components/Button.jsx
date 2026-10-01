import React from "react";
import PropTypes from "prop-types";

/**
 * Reusable Button component matching the clean UI style:
 * - primary: Deep Emerald Green (#047857), hover #065F46
 * - secondary: White with subtle border (#CBD5E1) and dark text (#0F172A)
 * - accent: Amber/Mustard (#D99A2B)
 * - danger: Red (#DC2626)
 */
export default function Button({
  children,
  onClick,
  type = "button",
  variant = "primary",
  disabled = false,
  className = "",
}) {
  const baseClasses =
    "inline-flex items-center justify-center px-4 py-2.5 text-sm font-semibold rounded-lg transition-colors shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-2";

  const variantClasses = {
    primary:
      "bg-[#047857] text-white hover:bg-[#065F46] focus:ring-[#047857] border border-transparent",
    secondary:
      "bg-white text-[#0F172A] border border-[#CBD5E1] hover:bg-slate-50 focus:ring-slate-300",
    accent:
      "bg-[#D99A2B] text-white hover:bg-[#B45309] focus:ring-[#D99A2B] border border-transparent",
    danger:
      "bg-[#DC2626] text-white hover:bg-[#B91C1C] focus:ring-[#DC2626] border border-transparent",
  }[variant] || "bg-[#047857] text-white hover:bg-[#065F46] focus:ring-[#047857]";

  const disabledClasses = disabled ? "opacity-50 cursor-not-allowed pointer-events-none" : "cursor-pointer";

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`${baseClasses} ${variantClasses} ${disabledClasses} ${className}`}
    >
      {children}
    </button>
  );
}

Button.propTypes = {
  children: PropTypes.node.isRequired,
  onClick: PropTypes.func,
  type: PropTypes.oneOf(["button", "submit", "reset"]),
  variant: PropTypes.oneOf(["primary", "secondary", "accent", "danger"]),
  disabled: PropTypes.bool,
  className: PropTypes.string,
};
