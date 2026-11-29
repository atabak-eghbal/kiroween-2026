import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import './styles/index.css';
import Landing from './routes/Landing.js';
import Certificate from './routes/Certificate.js';
import Package from './routes/Package.js';
import NotFound from './routes/NotFound.js';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/r/:owner/:repo" element={<Certificate />} />
        <Route path="/p" element={<Package />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
