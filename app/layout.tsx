import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Body Measurement Estimator',
  description:
    'Estimate body measurements from a photo using MediaPipe Pose — all processing happens locally in your browser.',
  keywords: ['body measurement', 'pose estimation', 'MediaPipe', 'AI'],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased">{children}</body>
    </html>
  );
}
