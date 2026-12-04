import React, { useState } from 'react';

import Button from '@/lib/Common/Button';
import { UserModalType } from '@/types';

import UsersModal from './index';

const UsersModalDemo: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedUsers, setSelectedUsers] = useState<UserModalType[]>([]);

  const handleOpenModal = () => {
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
  };

  const handleUserSelect = (users: UserModalType[]) => {
    setSelectedUsers(users);
    console.log('Selected users:', users);
  };

  return (
    <div className="p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-2xl font-bold mb-6">Users Modal Demo</h1>

        <div className="mb-6">
          <Button
            variant="filled"
            title="Open Users Modal"
            onClick={handleOpenModal}
            className="px-6 py-3"
          />
        </div>

        {selectedUsers.length > 0 && (
          <div className="bg-muted/50 rounded-lg p-4 mb-6">
            <h3 className="text-lg font-semibold mb-3">Selected Users:</h3>
            <ul className="space-y-2">
              {selectedUsers.map((user) => (
                <li
                  key={user.id}
                  className="flex items-center justify-between bg-card p-3 rounded border"
                >
                  <div>
                    <span className="font-medium">{user.name}</span>
                    <span className="text-muted-foreground ml-2">
                      ({user.email})
                    </span>
                  </div>
                  <span className="bg-blue-100 text-blue-800 dark:text-blue-300 px-2 py-1 rounded text-xs">
                    {user.role}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <UsersModal
          isOpen={isModalOpen}
          onClose={handleCloseModal}
          onUserSelect={handleUserSelect}
        />
      </div>
    </div>
  );
};

export default UsersModalDemo;
