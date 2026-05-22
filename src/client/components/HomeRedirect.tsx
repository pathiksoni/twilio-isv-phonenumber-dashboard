import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Box } from '@twilio-paste/core/box';
import { Spinner } from '@twilio-paste/core/spinner';

export function HomeRedirect() {
  const [destination, setDestination] = useState<string | null>(null);

  useEffect(() => {
    checkDestination();
  }, []);

  const checkDestination = async () => {
    try {
      const token = localStorage.getItem('authToken');
      const response = await fetch('/api/aggregates', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const result = await response.json();
        const totalNumbers = result.data?.totalNumbers || 0;

        // Redirect to sync if no data, otherwise dashboard
        setDestination(totalNumbers === 0 ? '/sync' : '/dashboard');
      } else {
        // Fallback to dashboard on error
        setDestination('/dashboard');
      }
    } catch (err) {
      console.error('Failed to check data status:', err);
      setDestination('/dashboard');
    }
  };

  if (!destination) {
    return (
      <Box
        display="flex"
        justifyContent="center"
        alignItems="center"
        minHeight="100vh"
      >
        <Spinner size="sizeIcon110" decorative={false} title="Loading..." />
      </Box>
    );
  }

  return <Navigate to={destination} replace />;
}
