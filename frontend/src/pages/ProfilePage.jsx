import { useState, useEffect, useRef } from "react";
import api from "../utils/api.js";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";

export default function Profile() {
  const [userData, setUserData] = useState(null);
  const [newFirstName, setNewFirstName] = useState("");
  const [newLastName, setNewLastName] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isEditFormOpen, setIsEditFormOpen] = useState(false);
  const [isUpdatePasswordFormOpen, setIsUpdatePasswordFormOpen] =
    useState(false);
  const fileInputRef = useRef(null);
  const [profilePicInfo, setProfilePicInfo] = useState(null);
  const [error, setError] = useState("");

  const userId = localStorage.getItem("user_id");
  const savedImgUrl = profilePicInfo?.url || localStorage.getItem("img-url");
  const navigate = useNavigate();

  // Get user data
  useEffect(() => {
    const getData = async () => {
      try {
        const response = await api.get(`/auth/profile/${userId}`);

        const data = response.data;

        setUserData(data.user);
      } catch (err) {
        setError(err.message);
      }
    };
    getData();
  }, []);

  // Update a user's names
  const handleUpdateNames = async (e) => {
    e.preventDefault();
    setError("");

    const trimmedFirst = newFirstName.trim();
    const trimmedLast = newLastName.trim();

    if (!trimmedFirst || !trimmedLast) {
      setError("First and Last name are required.");
      return;
    }

    try {
      const response = await api.patch(`/auth/profile/${userId}`, {
        newFirstName: trimmedFirst,
        newLastName: trimmedLast,
      });

      const data = response.data;

      // Re-render user information after update
      setUserData((prevState) => ({
        ...prevState,
        first_name: trimmedFirst,
        last_name: trimmedLast,
      }));

      setIsEditFormOpen(false);
      alert(data.message);
    } catch (err) {
      setError(err.message);
    }
  };

  // Update a user's password
  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    setError("");

    try {
      const response = await api.patch(`/auth/password/${userId}`, {
        password,
        newPassword,
      });

      const data = response.data;

      alert(data.message);
      setIsUpdatePasswordFormOpen(false);
    } catch (err) {
      setError(err.message);
    }
  };

  // Delete a user account
  const handleDeleteAccount = async () => {
    try {
      const response = await api.delete(`/user/${userId}`);

      const data = response.data;

      alert(data.message);
      localStorage.clear();
      navigate("/login");
    } catch (err) {
      setError(err.message);
    }
  };

  // Upload a profile picture
  const handleFileUploadBtnClick = () => {
    fileInputRef.current?.click();
  };

  const handleProfilePicUpload = async (e) => {
    try {
      const file = e.target.files?.[0];
      if (!file) return;

      const formData = new FormData();
      formData.append("app_name", "screeni");
      formData.append("image", file);

      const response = await fetch("http://localhost:5001/api/images/upload", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.message || "Image upload failed");
      }

      setProfilePicInfo(data);
      localStorage.setItem("img-url", data.url);
      e.target.value = "";
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="profile-container">
      <Navbar />

      <h1>PROFILE</h1>

      <div className="profile">
        <div className="profile-pic">
          {savedImgUrl && (
            <img
              className="profile-pic-img"
              src={savedImgUrl}
              alt="Profile Picture"
            />
          )}
        </div>

        <div className="profile-data">
          <div className="name">
            <p>{userData?.first_name}</p>
            <p>{userData?.last_name}</p>
          </div>
          <div className="email">
            <p>{userData?.email}</p>
          </div>
        </div>
        <div className="update-btns">
          <button
            className="profile-edit-btn"
            onClick={() => {
              setNewFirstName(userData?.first_name || "");
              setNewLastName(userData?.last_name || "");
              setIsEditFormOpen(true);
            }}
          >
            Update Name
          </button>
          <button
            className="update-password-btn"
            onClick={() => {
              setIsUpdatePasswordFormOpen(true);
            }}
          >
            Update Password
          </button>
          <button
            className="upload-profile-pic-btn"
            onClick={handleFileUploadBtnClick}
          >
            Update Picture
          </button>
        </div>
        <button
          className="profile-delete-btn"
          onClick={() => {
            setIsDeleteModalOpen(true);
          }}
        >
          Delete Account
        </button>
      </div>

      {/* Edit user names form */}
      {isEditFormOpen && (
        <div className="modal-overlay">
          <div className="edit-form-container">
            <h3>Edit Name</h3>
            <form className="edit-names" onSubmit={handleUpdateNames}>
              <div className="form-group">
                <label>First Name</label>
                <input
                  type="text"
                  value={newFirstName}
                  onChange={(e) => setNewFirstName(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>Last Name</label>
                <input
                  type="text"
                  value={newLastName}
                  onChange={(e) => setNewLastName(e.target.value)}
                  required
                />
              </div>
              {error && <p className="error-msg">{error}</p>}
              <div className="form-btns">
                <button
                  type="button"
                  className="edit-form-cancel-btn"
                  onClick={() => {
                    setIsEditFormOpen(false);
                    setError("");
                  }}
                >
                  Cancel
                </button>
                <button className="edit-form-submit-btn" type="submit">
                  Update
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit user password form */}
      {isUpdatePasswordFormOpen && (
        <div className="modal-overlay">
          <div className="edit-password-form-container">
            <h3>Update Password</h3>
            <form className="update-password" onSubmit={handleUpdatePassword}>
              <div className="form-group">
                <label>Current Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>New Password</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>
              <div className="form-btns">
                <button
                  type="button"
                  className="password-form-cancel-btn"
                  onClick={() => setIsUpdatePasswordFormOpen(false)}
                >
                  Cancel
                </button>
                <button className="password-form-submit-btn" type="submit">
                  Update
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete account confirmation modal */}
      {isDeleteModalOpen && (
        <div className="modal-overlay">
          <div className="delete-account-modal">
            <p className="delete-account-msg">
              Are you sure you want to delete your account?
            </p>
            <p className="delete-account-msg">
              You will lose all your watchlist data permanently.
            </p>
            <div className="delete-modal-btns">
              <button
                className="profile-delete-modal-cancel-btn"
                onClick={() => setIsDeleteModalOpen(false)}
              >
                Cancel
              </button>
              <button
                className="profile-delete-modal-btn"
                onClick={handleDeleteAccount}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Profile pic upload input */}
      <div className="profile-pic-uploader">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleProfilePicUpload}
        />
      </div>
    </div>
  );
}
