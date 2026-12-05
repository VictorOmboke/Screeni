import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import api from "../utils/api.js";
import { Plus, X, Trash, SquareRoundCorner, Badge } from "lucide-react";

export default function Watchlist() {
  const [watchlist, setWatchlist] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState(null);

  const [sortOrder, setSortOrder] = useState("oldest");
  const [deleteMsg, setDeleteMsg] = useState("");

  const [currReview, setCurrReview] = useState(null);
  const [rating, setRating] = useState("");
  const [reviewText, setReviewText] = useState("");
  const [reviewStatus, setReviewStatus] = useState("");

  const [watchlistCount, setWatchlistCount] = useState(0);
  const counterUrl = "http://localhost:3031";

  const [isMustWatch, setIsMustWatch] = useState(false);
  const thresholdUrl = "http://localhost:8001";

  const [error, setError] = useState("");

  // Router hook to navigate users programmatically
  const navigate = useNavigate();

  // get data from backend
  useEffect(() => {
    const getData = async () => {
      try {
        // Get auth token from local storage
        const accessToken = localStorage.getItem("token");

        // Handle user access
        if (!accessToken) {
          // Send user's back to login if they don't have access.
          navigate("/");
          return; // Exit function
        }

        // Get watchlist count
        const userId = localStorage.getItem("user_id");

        // Make call to backend api
        const response = await api.get("/watchlist/");

        // Parse response data
        const data = await response.data;
        const items = data.watchlist;

        // Store response
        setWatchlist(items);

        const currCounterValue = await getWatchlistCount(userId);
        const difference = items.length - currCounterValue;

        if (difference !== 0) {
          await adjustWatchlistCount(userId, difference);
        }
      } catch (err) {
        setError(err.message);
      }
    };
    getData();
  }, []);

  // Launch title details modal
  const handleCardClick = async (mediaItemId) => {
    try {
      const getReviewId = (userId, itemId) => `review_id_${userId}_${itemId}`;

      // Reset review states
      setCurrReview(null);
      setRating("");
      setReviewText("");
      setReviewStatus("");
      setIsMustWatch(false);

      // Load reviews
      const reviewId = localStorage.getItem(
        getReviewId(localStorage.getItem("user_id"), mediaItemId)
      );

      if (reviewId) {
        const reviewResponse = await fetch(
          `http://localhost:3000/reviews/${reviewId}?app_key=screeni`,
          {
            method: "GET",
            headers: { "Content-Type": "application/json" },
          }
        );

        if (reviewResponse.ok) {
          const reviewData = await reviewResponse.json();
          const existingReview = reviewData.data;
          await checkMustWatchThreshold(existingReview.rating);

          setCurrReview(existingReview);
          setRating(existingReview.rating);
          setReviewText(existingReview.review_text);
        } else if (reviewResponse.status === 404) {
          localStorage.removeItem(
            getReviewId(localStorage.getItem("user_id"), mediaItemId)
          );
        }
      }

      // Make call to backend
      const response = await api.get(`/watchlist/media_item/${mediaItemId}`);

      // Parse  response data
      const data = await response.data;

      // Store title details
      setSelectedItem(data.watchlist_item_details);
      setIsModalOpen(true);
    } catch (err) {
      setError(err.message);
    }
  };

  // Handle deleting a watchlist item
  const handleDelete = async () => {
    if (!itemToDelete) return;
    try {
      // Make call to backend
      const response = await api.delete(`/watchlist/item/${itemToDelete}`);

      // Parse data
      const data = await response.data;

      const userId = localStorage.getItem("user_id");

      // Store response
      setDeleteMsg(data.message);

      // Update watchlist
      setWatchlist(
        watchlist.filter((item) => item.watchlist_item_id !== itemToDelete)
      );

      // Decrement watchlist count
      await adjustWatchlistCount(userId, -1);

      setIsDeleteModalOpen(false);
      setItemToDelete(null);
      alert(data.message);
    } catch (err) {
      setError(err.message);
    }
  };

  // Handle the list sorting functionality
  const handleSortToggle = () => {
    setSortOrder((prevOrder) => (prevOrder === "oldest" ? "newest" : "oldest"));
  };

  // Sort watchlist based on order state
  const sortedWatchlist = [...watchlist].sort((a, b) => {
    if (sortOrder === "oldest") {
      // Sorted From oldest to newest
      return a.watchlist_item_id - b.watchlist_item_id;
    } else {
      // Sorted from newest to oldest
      return b.watchlist_item_id - a.watchlist_item_id;
    }
  });

  // Handle uploading user reviews
  const handleSaveReview = async (e) => {
    e.preventDefault();

    const userId = Number(localStorage.getItem("user_id"));
    const itemId = selectedItem.media_item_id;
    const reviewId = currReview?.review_id;
    const isEditing = Boolean(reviewId);

    const url = isEditing
      ? `http://localhost:3000/reviews/${reviewId}`
      : `http://localhost:3000/reviews/`;
    const method = isEditing ? "PATCH" : "POST";
    const payload = isEditing
      ? {
          app_key: "screeni",
          user_id: userId,
          new_rating: Number(rating),
          new_review_text: reviewText.trim(),
        }
      : {
          app_key: "screeni",
          user_id: userId,
          item_id: itemId,
          rating: Number(rating),
          review_text: reviewText.trim(),
        };

    try {
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to save review");
      }

      const activeReviewId = isEditing ? reviewId : data.review_id;
      const savedReview = {
        review_id: activeReviewId,
        user_id: userId,
        item_id: itemId,
        rating: Number(rating),
        review_text: reviewText.trim(),
      };

      await checkMustWatchThreshold(rating);
      localStorage.setItem(
        `review_id_${userId}_${itemId}`,
        String(activeReviewId)
      );
      setCurrReview(savedReview);
      setReviewStatus(
        data.message || (isEditing ? "Review Updated" : "Review Saved")
      );
    } catch (err) {
      setReviewStatus(err.message);
    }
  };

  const handleDeleteReview = async () => {
    const reviewId = currReview?.review_id;
    if (!reviewId) {
      return;
    }

    try {
      const response = await fetch(
        `http://localhost:3000/reviews/${reviewId}?app_key=${
          currReview?.app_key || "screeni"
        }&user_id=${currReview?.user_id || localStorage.getItem("user_id")}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || "Failed to delete review");
      }

      localStorage.removeItem(
        `review_id_${currReview.user_id}_${currReview.item_id}`
      );
      setCurrReview(null);
      setRating("");
      setReviewText("");
      setIsMustWatch(false);
    } catch (err) {
      console.error(err.message);
    }
  };

  // Count number of watchlist items
  const getWatchlistCount = async (userId) => {
    if (!userId) {
      return 0;
    }

    try {
      const params = new URLSearchParams({
        applicationId: "screeni",
        counterType: "watchlist_count",
      });

      const response = await fetch(
        `${counterUrl}/counters/${encodeURIComponent(String(userId))}?${params}`
      );

      if (!response.ok) {
        return 0;
      }

      const data = await response.json();
      setWatchlistCount(data.value ?? 0);
      return data.value ?? 0;
    } catch (err) {
      console.error("Failed to fetch watchlist counter:", err);
    }
  };

  // Update watchlist counter
  const adjustWatchlistCount = async (userId, amount) => {
    if (!userId) {
      return;
    }
    try {
      const response = await fetch(`${counterUrl}/counters/increment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId: "screeni",
          targetId: String(userId),
          counterType: "watchlist_count",
          amount,
        }),
      });

      if (!response.ok) {
        return;
      }

      const data = await response.json();
      setWatchlistCount(data.value ?? 0);
    } catch (err) {
      console.error("Failed to update watchlist counter:", err);
    }
  };

  // Determine if a title is a must watch
  const checkMustWatchThreshold = async (score) => {
    const numericScore = Number(score);
    if (!score || Number.isNaN(numericScore)) {
      setIsMustWatch(false);
      return;
    }

    try {
      const response = await fetch(`${thresholdUrl}/api/threshold/check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          value: numericScore,
          min: 8,
          max: 10,
        }),
      });

      if (!response.ok) {
        setIsMustWatch(false);
        return;
      }

      const data = await response.json();
      setIsMustWatch(data.result === "pass");
    } catch (err) {
      console.error("threshold check failed:", err);
      setIsMustWatch(false);
    }
  };

  return (
    <div className="watchlist-container">
      <Navbar />

      <h1>WATCHLIST</h1>

      <div className="action-btns">
        <button className="sort-btn" onClick={handleSortToggle}>
          {sortOrder === "oldest" ? "Oldest" : "Newest"}
        </button>

        <span className="watchlist-counter">Titles: {watchlistCount}</span>

        <button className="add-btn" onClick={() => navigate("/search")}>
          <Plus strokeWidth={3} />
        </button>
      </div>

      <div className="watchlist-grid">
        {watchlist.length === 0 ? (
          <div className="empty-list-msg">
            <p>Your watchlist is empty</p>
            <p>Go search up some titles!</p>
          </div>
        ) : (
          sortedWatchlist.map((item) => (
            <div
              key={item.watchlist_item_id}
              className="title-card"
              onClick={() => handleCardClick(item.media_item_id)}
            >
              {/* Extract data */}
              {item.poster_path && (
                <img
                  src={`https://image.tmdb.org/t/p/w500${item.poster_path}`}
                  alt={item.title}
                />
              )}
              <p>{item.title}</p>
              <span>{item.release_date.slice(0, 4)}</span>
              <button
                className="delete-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  setItemToDelete(item.watchlist_item_id);
                  setIsDeleteModalOpen(true);
                }}
              >
                <Trash size={20} strokeWidth={1.5} />
              </button>
            </div>
          ))
        )}
      </div>

      {/* Handle delete confirmation modal */}
      {isDeleteModalOpen && (
        <div className="delete-modal-overlay">
          <div className="delete-confirmation-modal modal-content">
            <p className="delete-modal-msg">
              Are you sure you want to delete this from your watchlist?
            </p>
            <p className="delete-modal-msg">You will have to add this back.</p>
            <div className="delete-modal-btns">
              <button
                className="delete-modal-cancel-btn"
                onClick={() => {
                  setIsDeleteModalOpen(false);
                  setItemToDelete(null);
                }}
              >
                Cancel
              </button>
              <button className="delete-modal-btn" onClick={handleDelete}>
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Handle title modal */}
      {isModalOpen && selectedItem && (
        <div className="modal-overlay">
          <div className="modal-content">
            <button
              className="modal-close-btn"
              onClick={() => setIsModalOpen(false)}
            >
              <X size={25} strokeWidth={2.5} />
            </button>
            <div className="img-container">
              {selectedItem.poster_path && (
                <img
                  src={`https://image.tmdb.org/t/p/w500${selectedItem.poster_path}`}
                  alt={selectedItem.title}
                />
              )}
            </div>
            <div className="details-container">
              <div className="modal-title-year">
                <span className="modal-title">{selectedItem.title}</span>
                <span className="modal-year">
                  {` (${selectedItem.release_date.slice(0, 4)})`}
                </span>
              </div>
              <p className="modal-runtime">
                {selectedItem.runtime_minutes
                  ? `${selectedItem.runtime_minutes}m`
                  : `${selectedItem.num_of_seasons} Seasons`}
              </p>
              <p className="modal-creator">
                {selectedItem.director || selectedItem.creator}
              </p>
              <p className="modal-genre">{selectedItem.genre}</p>
              <h3>Overview</h3>
              <p className="modal-overview">{selectedItem.overview}</p>

              {/* Rating and reviews form */}
              <div className="reviews-form-container">
                <form className="review-form" onSubmit={handleSaveReview}>
                  <h4>Ratings & Reviews</h4>
                  {isMustWatch && (
                    <div className="must-watch-badge">Must Watch</div>
                  )}

                  <label>Rating:</label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={rating}
                    onChange={(e) => setRating(e.target.value)}
                  />
                  <label>Review:</label>
                  <textarea
                    placeholder="Write a review..."
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                  />
                  <div className="review-actions">
                    <button className="review-submit-btn">
                      {currReview ? "Update Review" : "Submit Review"}
                    </button>

                    {currReview && (
                      <button
                        className="review-delete-btn"
                        type="button"
                        onClick={handleDeleteReview}
                      >
                        Delete Review
                      </button>
                    )}
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
