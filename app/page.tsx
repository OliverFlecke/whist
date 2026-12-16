import styles from "./page.module.css";

export default function Home() {
	return (
		<main className={styles.main}>
			<section className={styles.content}>
				<p className={styles.eyebrow}>Whist</p>
				<h1 className={styles.title}>Whist on Cloudflare Workers</h1>
				<a className={styles.link} href="/api/hello">
					API route
				</a>
			</section>
		</main>
	);
}
