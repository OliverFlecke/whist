import type { ButtonHTMLAttributes } from "react";
import styles from "./Button.module.css";

type Variant = "primary" | "secondary";

const VARIANT: Record<Variant, string> = {
	primary: styles.primary,
	secondary: styles.secondary,
};

// The one button style for the app. Callers add placement through className only.
export function Button({
	variant = "primary",
	className,
	...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
	const classes = [styles.button, VARIANT[variant], className].filter(Boolean);
	return <button type="button" {...rest} className={classes.join(" ")} />;
}
