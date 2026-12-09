
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import Movies from "./pages/Movies";
import TVShows from "./pages/TVShows";
import Search from "./pages/Search";
import Watchlist from "./pages/Watchlist";
import NotFound from "./pages/NotFound";
import CaptchaGate from "./components/CaptchaGate";
import AuthGate from "./components/AuthGate";
import Layout from './components/Layout';
import { DetailsModalProvider } from './context/DetailsModalContext';
import { CollectionModalProvider } from './context/CollectionModalContext';
const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <CaptchaGate>
      <AuthGate>
      <DetailsModalProvider>
      <CollectionModalProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Index />} />
            <Route path="/movies" element={<Movies />} />
            <Route path="/tv-shows" element={<TVShows />} />
            <Route path="/search" element={<Search />} />
            <Route path="/watchlist" element={<Watchlist />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
      </CollectionModalProvider>
      </DetailsModalProvider>
      </AuthGate>
      </CaptchaGate>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
