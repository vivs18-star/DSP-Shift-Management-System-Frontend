import { combineReducers } from 'redux';
import { persistReducer } from 'redux-persist';
import storage from 'redux-persist/lib/storage';

import userReducer from './ducks/user';

const userPersistConfig = {
  key: 'user',
  storage,
  blacklist: ['token', 'refreshToken', 'permissions']
};

const persistConfig = {
  key: 'demo',
  storage,
  whitelist: ['user']
};

const rootReducer = combineReducers({
  user: persistReducer(userPersistConfig, userReducer)
});

export default persistReducer(persistConfig, rootReducer);
