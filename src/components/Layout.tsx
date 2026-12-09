import React from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';
import DetailsModal from './DetailsModal';
import CollectionModal from './CollectionModal';

const Layout: React.FC = () => (
  <>
    <Navbar />
    <Outlet />
    <DetailsModal />
    <CollectionModal />
  </>
);

export default Layout;
