import React, { createContext, useContext, useReducer, useEffect } from 'react';
import { API_ENDPOINTS } from '../config/api';
import authService from '../services/authService';
import {
  NETWORK_MESSAGE,
  apiFetch,
  fieldErrorsFromPayload,
  friendlyErrorMessage,
  messageFromPayload,
} from '../utils/apiErrors';

// Écrit la session avant le dispatch : les pages ouvertes juste après la connexion
// lisent le jeton dans localStorage dès leur premier rendu.
const persistSession = ({ access, refresh, typeUtilisateur }) => {
  localStorage.setItem('access_token', access);
  localStorage.setItem('refresh_token', refresh || '');
  localStorage.setItem('type_utilisateur', typeUtilisateur || '');
};

const readJson = async (response) => {
  try {
    return await response.json();
  } catch {
    return null;
  }
};

// Actions pour le reducer
const AUTH_ACTIONS = {
  LOGIN_START: 'LOGIN_START',
  LOGIN_SUCCESS: 'LOGIN_SUCCESS',
  LOGIN_FAILURE: 'LOGIN_FAILURE',
  LOGOUT: 'LOGOUT',
  REGISTER_START: 'REGISTER_START',
  REGISTER_SUCCESS: 'REGISTER_SUCCESS',
  REGISTER_FAILURE: 'REGISTER_FAILURE',
  UPDATE_USER: 'UPDATE_USER',
  CLEAR_ERROR: 'CLEAR_ERROR',
  RESTORE_COMPLETE: 'RESTORE_COMPLETE'
};

// État initial
const getInitialState = () => {
  const token = localStorage.getItem('access_token');
  const refresh_token = localStorage.getItem('refresh_token');
  const type_utilisateur = localStorage.getItem('type_utilisateur');
  
  return {
    user: null,
    token,
    refresh_token,
    isAuthenticated: !!token,
    loading: !!token, // Si on a un token, on est en cours de chargement/restauration
    error: null,
    type_utilisateur
  };
};

const initialState = getInitialState();

// Reducer
const authReducer = (state, action) => {
  switch (action.type) {
    case AUTH_ACTIONS.LOGIN_START:
      return {
        ...state,
        loading: true,
        error: null
      };
    
    case AUTH_ACTIONS.LOGIN_SUCCESS:
      return {
        ...state,
        loading: false,
        isAuthenticated: true,
        user: action.payload.user,
        token: action.payload.token,
        refresh_token: action.payload.refresh_token,
        type_utilisateur: action.payload.user.type_utilisateur,
        error: null
      };
    
    case AUTH_ACTIONS.LOGIN_FAILURE:
      return {
        ...state,
        loading: false,
        isAuthenticated: false,
        user: null,
        token: null,
        refresh_token: null,
        type_utilisateur: null,
        error: action.payload
      };
    
    case AUTH_ACTIONS.LOGOUT:
      return {
        ...state,
        isAuthenticated: false,
        user: null,
        token: null,
        refresh_token: null,
        type_utilisateur: null,
        error: null
      };
    
    case AUTH_ACTIONS.REGISTER_START:
      return {
        ...state,
        loading: true,
        error: null
      };
    
    case AUTH_ACTIONS.REGISTER_SUCCESS:
      return {
        ...state,
        loading: false,
        error: null
      };
    
    case AUTH_ACTIONS.REGISTER_FAILURE:
      return {
        ...state,
        loading: false,
        error: action.payload
      };
    
    case AUTH_ACTIONS.UPDATE_USER:
      return {
        ...state,
        user: { ...state.user, ...action.payload }
      };
    
    case AUTH_ACTIONS.CLEAR_ERROR:
      return {
        ...state,
        error: null
      };
    
    case AUTH_ACTIONS.RESTORE_COMPLETE:
      return {
        ...state,
        loading: false
      };
    
    default:
      return state;
  }
};

// Création du contexte
const AuthContext = createContext();

// Provider component
export const AuthProvider = ({ children }) => {
  const [state, dispatch] = useReducer(authReducer, initialState);

  // Effet pour restaurer l'utilisateur au chargement
  useEffect(() => {
    const restoreUser = async () => {
      const token = localStorage.getItem('access_token');
      const typeUtilisateur = localStorage.getItem('type_utilisateur');
      
      console.log('AuthContext - restoreUser - token:', token);
      console.log('AuthContext - restoreUser - typeUtilisateur:', typeUtilisateur);
      
      // Si on a un token mais pas d'utilisateur (ne pas exiger type_utilisateur :
      // il peut être absent ou chaîne vide alors que le JWT est encore valide)
      if (token && !state.user) {
        try {
          console.log('AuthContext - Attempting to restore user...');
          // Tenter de restaurer les données utilisateur
          const response = await fetch('/api/accounts/me/', {
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json',
              'X-Client-App': 'toghinis-web',
            }
          });
          
          if (response.ok) {
            const userData = await response.json();
            console.log('AuthContext - User restored successfully:', userData);
            dispatch({
              type: AUTH_ACTIONS.LOGIN_SUCCESS,
              payload: {
                user: userData,
                token: token,
                refresh_token: localStorage.getItem('refresh_token')
              }
            });
          } else {
            throw new Error('Token invalide');
          }
        } catch (error) {
          console.error('Erreur de restauration:', error);
          // Nettoyer le localStorage si le token est invalide
          localStorage.removeItem('access_token');
          localStorage.removeItem('refresh_token');
          localStorage.removeItem('type_utilisateur');
          dispatch({ type: AUTH_ACTIONS.LOGOUT });
        }
      }
      
      // Toujours terminer le chargement
      dispatch({ type: AUTH_ACTIONS.RESTORE_COMPLETE });
    };

    restoreUser();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- restauration session au montage uniquement
  }, []);

  // Effet pour sauvegarder le token dans localStorage
  useEffect(() => {
    if (state.token) {
      localStorage.setItem('access_token', state.token);
      localStorage.setItem('refresh_token', state.refresh_token || '');
      localStorage.setItem('type_utilisateur', state.type_utilisateur || '');
    } else {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('type_utilisateur');
    }
  }, [state.token, state.refresh_token, state.type_utilisateur]);

  // Note: on ne monkey-patche pas `window.fetch`.
  // Chaque requête vers l'API doit passer ses headers explicitement (Authorization via le token).

  // Actions
  const login = async (email, password) => {
    dispatch({ type: AUTH_ACTIONS.LOGIN_START });
    
    try {
      console.log('AuthContext.login - Attempting login with:', email);
      
      // Créer un FormData pour envoyer les données comme Django l'attend
      const formData = new FormData();
      formData.append('email', email);
      formData.append('password', password);
      
      const response = await apiFetch(API_ENDPOINTS.AUTH.LOGIN, {
        method: 'POST',
        headers: {
          'X-Client-App': 'toghinis-web',
        },
        body: formData,
        mode: 'cors'
      });

      const data = await readJson(response);

      if (response.ok && data) {
        persistSession({
          access: data.access,
          refresh: data.refresh,
          typeUtilisateur: data.user?.type_utilisateur,
        });
        dispatch({
          type: AUTH_ACTIONS.LOGIN_SUCCESS,
          payload: {
            user: data.user,
            token: data.access,
            refresh_token: data.refresh,
            type_utilisateur: data.user.type_utilisateur
          }
        });
        console.log('AuthContext.login - Returning success: true');
        return { success: true, user: data.user };
      } else {
        const message = messageFromPayload(
          data,
          response.status,
          'Connexion impossible. Vérifiez votre e-mail et votre mot de passe.'
        );
        dispatch({ type: AUTH_ACTIONS.LOGIN_FAILURE, payload: message });
        return { success: false, error: message, fieldErrors: fieldErrorsFromPayload(data) };
      }
    } catch (error) {
      const message = friendlyErrorMessage(error, NETWORK_MESSAGE);
      dispatch({ type: AUTH_ACTIONS.LOGIN_FAILURE, payload: message });
      return { success: false, error: message };
    }
  };

  const register = async (userData) => {
    dispatch({ type: AUTH_ACTIONS.REGISTER_START });
    
    try {
      const response = await apiFetch(API_ENDPOINTS.AUTH.REGISTER, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-Client-App': 'toghinis-web',
        },
        body: JSON.stringify(userData),
        mode: 'cors'
      });

      const data = await readJson(response);

      if (response.ok && data) {
        // L'API renvoie les mêmes champs que la connexion : on connecte l'utilisateur
        // pour permettre la suite du parcours (ex. inscription fournisseur en plusieurs étapes).
        persistSession({
          access: data.access,
          refresh: data.refresh,
          typeUtilisateur: data.user?.type_utilisateur,
        });
        dispatch({
          type: AUTH_ACTIONS.LOGIN_SUCCESS,
          payload: {
            user: data.user,
            token: data.access,
            refresh_token: data.refresh,
            type_utilisateur: data.user?.type_utilisateur
          }
        });
        return {
          success: true,
          emailConfirmationRequired: Boolean(data.email_confirmation_required),
          message: data.message || '',
          email: data.user?.email || userData.email || '',
          devCode: data.dev_code || '',
          user: data.user,
          access: data.access,
          refresh: data.refresh,
        };
      } else {
        const msg = messageFromPayload(
          data,
          response.status,
          "L'inscription n'a pas abouti. Vérifiez le formulaire puis réessayez."
        );
        dispatch({ type: AUTH_ACTIONS.REGISTER_FAILURE, payload: msg });
        return { success: false, error: msg, fieldErrors: fieldErrorsFromPayload(data) };
      }
    } catch (error) {
      const msg = friendlyErrorMessage(error, NETWORK_MESSAGE);
      dispatch({ type: AUTH_ACTIONS.REGISTER_FAILURE, payload: msg });
      return { success: false, error: msg };
    }
  };

  const logout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user');
    localStorage.removeItem('type_utilisateur');
    dispatch({ type: AUTH_ACTIONS.LOGOUT });
    window.location.href = '/';
  };

  const deleteAccount = async () => {
    await authService.deleteAccount();
    dispatch({ type: AUTH_ACTIONS.LOGOUT });
    window.location.href = '/';
  };

  const updateUser = (userData) => {
    dispatch({
      type: AUTH_ACTIONS.UPDATE_USER,
      payload: userData
    });
  };

  const clearError = () => {
    dispatch({ type: AUTH_ACTIONS.CLEAR_ERROR });
  };

  const value = {
    ...state,
    login,
    register,
    logout,
    deleteAccount,
    updateUser,
    clearError
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

// Hook pour utiliser le contexte
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth doit être utilisé dans un AuthProvider');
  }
  return context;
};

export default AuthContext;
