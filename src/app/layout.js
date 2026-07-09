import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/context/ThemeContext";
import Header from "@/components/layout/Header";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "SCRIBEA - Smart Lecture Notes",
  description: "Record online class audio, transcribe live, and generate detailed educational notes, flashcards, quizzes, and mind maps powered by AI.",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`${geistSans.variable} ${geistMono.variable}`}
      suppressHydrationWarning
    >
      <body style={{ minHeight: '100vh' }} suppressHydrationWarning>
        <ThemeProvider>
          <div className="platform-layout">
            <Header />
            <div className="main-content">
              <main style={{ padding: '24px', width: '100%' }}>
                {children}
              </main>
            </div>
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}
