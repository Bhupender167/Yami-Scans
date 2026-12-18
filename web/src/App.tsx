import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { HomePage } from './pages/HomePage';
import { BrowsePage } from './pages/BrowsePage';
import { SeriesPage } from './pages/SeriesPage';
import { ReaderPage } from './pages/ReaderPage';
import { BookmarksPage } from './pages/BookmarksPage';
import { ComicsPage } from './pages/ComicsPage';

function AppShell() {
  const location = useLocation();
  const isReader = location.pathname.startsWith('/read/');

  return (
    <>
      {!isReader && <Navbar />}
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/browse" element={<BrowsePage />} />
        <Route path="/comics" element={<ComicsPage />} />
        <Route path="/bookmarks" element={<BookmarksPage />} />
        <Route path="/series/:id" element={<SeriesPage />} />
        <Route path="/read/:id" element={<ReaderPage />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}
