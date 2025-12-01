import { Outlet } from 'react-router-dom';

const AuthLayout = () => {
  return (
    <div>
      <div>
        <div>
          <h1>ITU Tree</h1>
          <p>Welcome to ITU Tree Platform</p>
        </div>
        <div>
          <Outlet />
        </div>
      </div>
    </div>
  );
};

export default AuthLayout;
