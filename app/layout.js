import './globals.css';
import './winter.css';
import './studio.css';

export const metadata = {
  title: '요들랜드 경매',
  description: '요들랜드 리그 오브 레전드 내전과 대회 경매'
};

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
