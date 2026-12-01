import React from 'react';
import {BrowserRouter, Routes, Route, Navigate, useLocation, useParams} from "react-router-dom";
import MarketingPage from "./MarketingPage";
import SignUp from "./SignUp";
import SignIn from "./SignIn";
import ClubsList from "./Clubs";
import MembersList from "./Members";
import SignUpClub from "./SignUpClub";
import {AuthProvider} from "./AuthProvider";
import {PrivateRoute} from "./PrivateRoute";
import DashboardHome from "./dashboard/DashboardHome";
import DashboardUsers from "./dashboard/DashboardUsers";
import DashboardClubs from "./dashboard/DashboardClubs";
import DashboardRatingPeriods from "./dashboard/DashboardRatingPeriods";
import DashboardTournaments from "./dashboard/DashboardTournaments";
import DashboardTournamentNew from "./dashboard/DashboardTournamentNew";
import DashboardTournamentDetail from "./dashboard/DashboardTournamentDetail";
import NewGame from "./NewGame";
import DashboardGames from "./dashboard/DashboardGames";
import DashboardHosts from "./dashboard/DashboardHosts";
import Rating from "./Rating";
import ScoringRules from "./ScoringRules";
import Rules from "./Rules";
import ResetPassword from "./ResetPassword";
import PublicTournamentPage from "./PublicTournamentPage";
import { tournamentLinks } from "./utils/tournamentApplications";
import StreamOverlay from "./stream/StreamOverlay";
import NotFound from "./NotFound";

/** Окремий інстанс NewGame на кожну гру турніру — після збереження / зміни URL форма не тягне стан попередньої гри. */
function DashboardTournamentGame() {
  const { tournamentId, gameIndex } = useParams<{ tournamentId: string; gameIndex: string }>();
  return <NewGame key={`tournament-${tournamentId}-${gameIndex}`} />;
}

/** Редагування збереженої рейтингової гри: окремий інстанс на кожну гру, як і в турнірі. */
function DashboardRatingGameEdit() {
  const { gameId } = useParams<{ gameId: string }>();
  return <NewGame key={`rating-${gameId}`} />;
}

/**
 * Старе посилання `/tournaments/:id/apply` (його вже роздали) веде на вкладку подачі заявки.
 * Фрагмент `#g=` зберігаємо: це приватне посилання гостя на власну заявку.
 */
/** Старе посилання на окремий список заявок веде на вкладку тієї самої сторінки турніру. */
function TournamentApplicationsRedirect() {
  const { id } = useParams<{ id: string }>();
  return <Navigate replace to={{ pathname: `/tournaments/${id ?? ''}`, search: '?tab=applications' }} />;
}

function TournamentApplyRedirect() {
  const { id } = useParams<{ id: string }>();
  const { hash } = useLocation();
  const [pathname, search] = tournamentLinks(id ?? '').apply.split('?');
  return <Navigate replace to={{ pathname, search: `?${search}`, hash }} />;
}

const App = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<MarketingPage />}/>
          <Route path="register" element={<SignUp />} />
          <Route path="register-club" element={<SignUpClub />} />
          <Route path="login" element={<SignIn />} />
          <Route path="reset-password" element={<ResetPassword />} />
          <Route path="members" element={<MembersList />} />
          <Route path="clubs-rating" element={<Rating />} />
          <Route path="scoring" element={<ScoringRules />} />
          <Route path="rules" element={<Rules />} />
          <Route path="clubs" element={<ClubsList />} />
          <Route path="tournaments/:id" element={<PublicTournamentPage />} />
          <Route path="tournaments/:id/applications" element={<TournamentApplicationsRedirect />} />
          <Route path="tournaments/:id/apply" element={<TournamentApplyRedirect />} />
          <Route path="overlay" element={<StreamOverlay />} />
          <Route path="new-game" element={<NewGame />} />
          <Route path="profile" element={<PrivateRoute Component={DashboardHome}/>} />
          <Route path="profile/users" element={<PrivateRoute Component={DashboardUsers}/>} />
          <Route path="profile/clubs" element={<PrivateRoute Component={DashboardClubs}/>} />
          <Route path="profile/games" element={<PrivateRoute Component={DashboardGames}/>} />
          <Route path="profile/rating-periods" element={<PrivateRoute Component={DashboardRatingPeriods}/>} />
          <Route path="profile/hosts" element={<PrivateRoute Component={DashboardHosts}/>} />
          <Route path="profile/rating-game/:gameId" element={<PrivateRoute Component={DashboardRatingGameEdit}/>} />
          <Route path="profile/tournaments" element={<PrivateRoute Component={DashboardTournaments}/>} />
          <Route path="profile/tournaments/new" element={<PrivateRoute Component={DashboardTournamentNew}/>} />
          <Route path="profile/tournaments/:id" element={<PrivateRoute Component={DashboardTournamentDetail}/>} />
          <Route path="profile/tournament/:tournamentId/game/:gameIndex" element={<PrivateRoute Component={DashboardTournamentGame}/>} />
          <Route path="new-game-rating" element={<PrivateRoute Component={NewGame}/>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;