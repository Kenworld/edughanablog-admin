import {
    auth,
    onAuthStateChanged,
    db,
    storage,
    collection,
    addDoc,
    serverTimestamp,
    ref,
    uploadBytes,
    getDownloadURL,
    getDocs,
    query,
    where,
    orderBy,
    limit,
    startAfter,
    deleteDoc,
    doc,
    getDoc,
    updateDoc
} from './firebase.js'
document.addEventListener('DOMContentLoaded', function() {

// Listen for authentication state changes
onAuthStateChanged(auth, (user) => {
    if (!user) {
      window.location.href = 'index.html';
    } else {
      // If we're on the posts page, load posts
      if (window.location.pathname.includes('posts.html')) {
        initPostsPage();
      }
      // If we're on the addpost page, check if we're editing an existing post
      else if (window.location.pathname.includes('addpost.html')) {
        initAddPostPage();
      }
      // If we're on the comments page, load comments
      else if (window.location.pathname.includes('comments.html')) {
        initCommentsPage();
      }
      // If we're on the users page, load users
      else if (window.location.pathname.includes('users.html')) {
        initUsersPage();
      }
      // If we're on the dashboard page, load dashboard data
      else if (window.location.pathname.includes('dashboard.html') || window.location.pathname === '/') {
        initDashboard();
      }
    }
});

//Show welcome noyification
function showWelcomeNotification(username) {
    const notification = document.createElement('div');
    notification.className = 'notification success';
    notification.innerHTML = `
        <i class="fas fa-check-circle"></i>
        Welcome to Edu Ghana Admin Dashboard!
    `;

    document.body.appendChild(notification);

    // Show notification
    setTimeout(() => notification.classList.add('show'), 100);

    // Hide notification after 3 seconds
    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}
// Call the function to show the welcome notification

showWelcomeNotification();

// Posts page variables
let currentPosts = [];
let lastVisiblePost = null;
let postsPerPage = 10;
let currentPage = 1;
let totalPosts = 0;
let selectedPosts = new Set();

// Initialize the posts page
function initPostsPage() {
    if (!document.getElementById('postsTableBody')) return;

    // Set up event listeners
    document.getElementById('selectAll').addEventListener('change', toggleSelectAll);
    document.getElementById('prevPage').addEventListener('click', loadPreviousPage);
    document.getElementById('nextPage').addEventListener('click', loadNextPage);
    document.getElementById('searchButton').addEventListener('click', searchPosts);
    document.getElementById('deleteSelectedBtn').addEventListener('click', showDeleteModal);
    document.getElementById('cancelDelete').addEventListener('click', hideDeleteModal);
    document.getElementById('confirmDelete').addEventListener('click', deleteSelectedPosts);
    document.querySelector('.close-modal').addEventListener('click', hideDeleteModal);

    // Filter change listeners
    document.getElementById('categoryFilter').addEventListener('change', applyFilters);
    document.getElementById('statusFilter').addEventListener('change', applyFilters);

    // Load initial posts
    loadPosts();
}

// Load posts from Firestore
async function loadPosts(isNextPage = false) {
    try {
        showLoading();

        const categoryFilter = document.getElementById('categoryFilter').value;
        const statusFilter = document.getElementById('statusFilter').value;
        const searchTerm = document.getElementById('searchPosts').value.toLowerCase();

        // Build the query
        let postsQuery = collection(db, "Posts");
        let constraints = [];

        // Add filters if specified
        if (categoryFilter) {
            constraints.push(where("category", "==", categoryFilter));
        }
        if (statusFilter) {
            constraints.push(where("status", "==", statusFilter));
        }

        // Always order by created date
        constraints.push(orderBy("createdOn", "desc"));

        // Add pagination
        if (isNextPage && lastVisiblePost) {
            constraints.push(startAfter(lastVisiblePost));
        } else {
            // Reset pagination when it's not "next page"
            currentPage = 1;
        }

        // Apply limit
        constraints.push(limit(postsPerPage));

        // Execute query
        const q = query(postsQuery, ...constraints);
        const querySnapshot = await getDocs(q);

        // Process results
        currentPosts = [];

        if (querySnapshot.empty) {
            if (isNextPage) {
                // No more posts to load
                document.getElementById('nextPage').disabled = true;
                showNotification('No more posts to load', 'info');
                return;
            }
            // No posts at all
            renderEmptyTable();
            return;
        }

        // Store last visible doc for pagination
        lastVisiblePost = querySnapshot.docs[querySnapshot.docs.length - 1];

        // Process posts
        querySnapshot.forEach((doc) => {
            const post = { id: doc.id, ...doc.data() };

            // If search term is provided, filter locally
            if (searchTerm) {
                const title = post.title?.toLowerCase() || '';
                const content = post.content?.toLowerCase() || '';
                const excerpt = post.excerpt?.toLowerCase() || '';
                const author = post.author?.toLowerCase() || '';

                if (!(title.includes(searchTerm) || content.includes(searchTerm) ||
                      excerpt.includes(searchTerm) || author.includes(searchTerm))) {
                    return; // Skip this post as it doesn't match the search
                }
            }

            currentPosts.push(post);
        });

        // Enable/disable pagination
        document.getElementById('nextPage').disabled = querySnapshot.size < postsPerPage;
        document.getElementById('prevPage').disabled = currentPage === 1;

        // Update page info
        if (isNextPage) {
            currentPage++;
        }
        document.getElementById('currentPage').textContent = `Page ${currentPage}`;

        // Update showing/total
        document.getElementById('showing').textContent = currentPosts.length;

        // Render the posts
        renderPosts();

    } catch (error) {
        console.error("Error loading posts: ", error);
        showNotification('Error loading posts: ' + error.message, 'error');
        renderEmptyTable('Error loading posts. Please try again.');
    }
}

// Render posts in the table
function renderPosts() {
    const tableBody = document.getElementById('postsTableBody');

    if (!currentPosts.length) {
        renderEmptyTable();
        return;
    }

    let html = '';

    currentPosts.forEach(post => {
        const formattedDate = post.publishDate || 'No date';
        const statusClass = post.status === 'published' ? 'status-published' :
                           post.status === 'draft' ? 'status-draft' : 'status-pending';

        html += `
            <tr data-id="${post.id}">
                <td class="checkbox-column">
                    <input type="checkbox" class="post-checkbox" data-id="${post.id}">
                </td>
                <td class="image-column">
                    <img src="${post.featuredImage || 'img/placeholder.png'}" alt="${post.title}" class="post-image">
                </td>
                <td class="title-column">
                    <h4 class="post-title">${post.title}</h4>
                    <div class="post-slug">/${post.slug}</div>
                </td>
                <td class="category-column">
                    <span class="category-badge">${post.category || 'Uncategorized'}</span>
                </td>
                <td class="author-column">${post.author || 'Unknown'}</td>
                <td class="date-column">
                    <span class="post-date">${formattedDate}</span>
                </td>
                <td class="status-column">
                    <span class="status-badge ${statusClass}">${post.status || 'draft'}</span>
                </td>
                <td class="actions-column">
                    <div class="post-actions">
                        <button class="action-btn edit-btn" onclick="editPost('${post.id}')">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="action-btn delete-btn" onclick="showDeleteModal('${post.id}')">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    });

    tableBody.innerHTML = html;

    // Add event listeners to checkboxes
    document.querySelectorAll('.post-checkbox').forEach(checkbox => {
        checkbox.addEventListener('change', updateSelectedPosts);
    });
}

// Show loading state
function showLoading() {
    const tableBody = document.getElementById('postsTableBody');
    tableBody.innerHTML = `
        <tr class="loading-row">
            <td colspan="8">
                <div class="loading-spinner">
                    <i class="fas fa-circle-notch fa-spin"></i>
                    <span>Loading posts...</span>
                </div>
            </td>
        </tr>
    `;
}

// Show empty table message
function renderEmptyTable(message = 'No posts found') {
    const tableBody = document.getElementById('postsTableBody');
    tableBody.innerHTML = `
        <tr class="empty-row">
            <td colspan="8" class="text-center">
                <div class="empty-state">
                    <i class="fas fa-file-alt"></i>
                    <p>${message}</p>
                </div>
            </td>
        </tr>
    `;

    // Update counts
    document.getElementById('showing').textContent = '0';
    document.getElementById('deleteSelectedBtn').disabled = true;
}

// Toggle select all posts
function toggleSelectAll() {
    const selectAll = document.getElementById('selectAll');
    const checkboxes = document.querySelectorAll('.post-checkbox');

    checkboxes.forEach(checkbox => {
        checkbox.checked = selectAll.checked;
        const postId = checkbox.getAttribute('data-id');

        if (selectAll.checked) {
            selectedPosts.add(postId);
        } else {
            selectedPosts.delete(postId);
        }
    });

    updateDeleteButton();
}

// Update selected posts tracking
function updateSelectedPosts() {
    selectedPosts.clear();

    document.querySelectorAll('.post-checkbox:checked').forEach(checkbox => {
        selectedPosts.add(checkbox.getAttribute('data-id'));
    });

    // Update the "select all" checkbox
    const allChecked = document.querySelectorAll('.post-checkbox:checked').length ===
                      document.querySelectorAll('.post-checkbox').length;
    document.getElementById('selectAll').checked = allChecked && document.querySelectorAll('.post-checkbox').length > 0;

    updateDeleteButton();
}

// Update delete button state
function updateDeleteButton() {
    const deleteBtn = document.getElementById('deleteSelectedBtn');
    deleteBtn.disabled = selectedPosts.size === 0;

    if (selectedPosts.size > 0) {
        deleteBtn.innerHTML = `<i class="fas fa-trash"></i> Delete (${selectedPosts.size})`;
    } else {
        deleteBtn.innerHTML = `<i class="fas fa-trash"></i> Delete Selected`;
    }
}

// Show delete confirmation modal
function showDeleteModal(postId) {
    const modal = document.getElementById('deleteModal');

    if (postId) {
        // Single post delete
        selectedPosts.clear();
        selectedPosts.add(postId);
        document.getElementById('deleteCount').textContent = 'this post';
    } else {
        // Multiple posts delete
        document.getElementById('deleteCount').textContent = `${selectedPosts.size} posts`;
    }

    modal.classList.add('show');
}

// Hide delete confirmation modal
function hideDeleteModal() {
    const modal = document.getElementById('deleteModal');
    modal.classList.remove('show');
}

// Delete selected posts
async function deleteSelectedPosts() {
    try {
        const postIdsToDelete = Array.from(selectedPosts);
        hideDeleteModal();
        showNotification(`Deleting ${postIdsToDelete.length} post(s)...`, 'info');

        // Delete each post
        for (const postId of postIdsToDelete) {
            await deleteDoc(doc(db, "Posts", postId));
        }

        showNotification(`${postIdsToDelete.length} post(s) deleted successfully`, 'success');

        // Refresh posts list
        loadPosts();

        // Clear selection
        selectedPosts.clear();
        updateDeleteButton();

    } catch (error) {
        console.error("Error deleting posts: ", error);
        showNotification('Error deleting posts: ' + error.message, 'error');
    }
}

// Load previous page
function loadPreviousPage() {
    if (currentPage > 1) {
        currentPage -= 2; // Go back 2 pages, then loadPosts will add 1
        loadPosts(true);
    }
}

// Load next page
function loadNextPage() {
    loadPosts(true);
}

// Search posts
function searchPosts() {
    loadPosts(false);
}

// Apply category and status filters
function applyFilters() {
    loadPosts(false);
}

// Edit post function
window.editPost = function(postId) {
    window.location.href = `addpost.html?id=${postId}`;
};

// Make the showDeleteModal function globally accessible
window.showDeleteModal = showDeleteModal;

// Comments page variables
let currentComments = [];
let lastVisibleComment = null;
let commentsPerPage = 15;
let currentCommentsPage = 1;
let selectedComments = new Set();
let postsCache = {}; // Cache for post titles
let usersCache = {}; // Cache for user data

// Initialize the comments page
function initCommentsPage() {
    if (!document.getElementById('commentsTableBody')) return;

    // Set up event listeners
    document.getElementById('selectAll').addEventListener('change', toggleSelectAllComments);
    document.getElementById('prevPage').addEventListener('click', loadPreviousCommentsPage);
    document.getElementById('nextPage').addEventListener('click', loadNextCommentsPage);
    document.getElementById('searchButton').addEventListener('click', searchComments);
    document.getElementById('deleteSelectedBtn').addEventListener('click', showDeleteCommentsModal);
    document.getElementById('cancelDelete').addEventListener('click', hideDeleteModal);
    document.getElementById('confirmDelete').addEventListener('click', deleteSelectedComments);
    document.querySelector('.close-modal').addEventListener('click', hideDeleteModal);

    // Filter change listeners
    document.getElementById('postFilter').addEventListener('change', applyCommentsFilters);

    // Load posts for filter dropdown
    loadPostsForFilter();

    // Load initial comments
    loadComments();
}

// Load posts for the filter dropdown
async function loadPostsForFilter() {
    try {
        const postsQuery = query(collection(db, "Posts"), orderBy("title"));
        const querySnapshot = await getDocs(postsQuery);

        const postFilter = document.getElementById('postFilter');
        postFilter.innerHTML = '<option value="">All Posts</option>';

        querySnapshot.forEach((doc) => {
            const post = doc.data();
            postsCache[doc.id] = post.title; // Cache the title
            postFilter.innerHTML += `<option value="${doc.id}">${post.title}</option>`;
        });
    } catch (error) {
        console.error("Error loading posts for filter: ", error);
    }
}

// Load comments from Firestore
async function loadComments(isNextPage = false) {
    try {
        showCommentsLoading();

        const postFilter = document.getElementById('postFilter').value;
        const searchTerm = document.getElementById('searchComments').value.toLowerCase();

        // Build the query
        let commentsQuery = collection(db, "comments");
        let constraints = [];

        // Add post filter if specified
        if (postFilter) {
            constraints.push(where("postId", "==", postFilter));
        }

        // Always order by created date (newest first)
        constraints.push(orderBy("createdAt", "desc"));

        // Add pagination
        if (isNextPage && lastVisibleComment) {
            constraints.push(startAfter(lastVisibleComment));
        } else {
            // Reset pagination when it's not "next page"
            currentCommentsPage = 1;
        }

        // Apply limit
        constraints.push(limit(commentsPerPage));

        // Execute query
        const q = query(commentsQuery, ...constraints);
        const querySnapshot = await getDocs(q);

        // Process results
        currentComments = [];

        if (querySnapshot.empty) {
            if (isNextPage) {
                // No more comments to load
                document.getElementById('nextPage').disabled = true;
                showNotification('No more comments to load', 'info');
                return;
            }
            // No comments at all
            renderEmptyCommentsTable();
            return;
        }

        // Store last visible doc for pagination
        lastVisibleComment = querySnapshot.docs[querySnapshot.docs.length - 1];

        // Process comments and load related data
        for (const doc of querySnapshot.docs) {
            const comment = { id: doc.id, ...doc.data() };

            // If search term is provided, filter locally
            if (searchTerm) {
                const content = comment.content?.toLowerCase() || '';
                if (!content.includes(searchTerm)) {
                    continue; // Skip this comment as it doesn't match the search
                }
            }

            // Load user data if not cached
            if (comment.userId && !usersCache[comment.userId]) {
                try {
                    const userDoc = await getDoc(doc(db, "users", comment.userId));
                    if (userDoc.exists()) {
                        usersCache[comment.userId] = userDoc.data();
                    } else {
                        usersCache[comment.userId] = { name: 'Unknown User' };
                    }
                } catch (error) {
                    usersCache[comment.userId] = { name: 'Unknown User' };
                }
            }

            // Load post title if not cached
            if (comment.postId && !postsCache[comment.postId]) {
                try {
                    const postDoc = await getDoc(doc(db, "Posts", comment.postId));
                    if (postDoc.exists()) {
                        postsCache[comment.postId] = postDoc.data().title;
                    } else {
                        postsCache[comment.postId] = 'Deleted Post';
                    }
                } catch (error) {
                    postsCache[comment.postId] = 'Unknown Post';
                }
            }

            currentComments.push(comment);
        }

        // Enable/disable pagination
        document.getElementById('nextPage').disabled = querySnapshot.size < commentsPerPage;
        document.getElementById('prevPage').disabled = currentCommentsPage === 1;

        // Update page info
        if (isNextPage) {
            currentCommentsPage++;
        }
        document.getElementById('currentPage').textContent = `Page ${currentCommentsPage}`;

        // Update showing/total
        document.getElementById('showing').textContent = currentComments.length;
        document.getElementById('totalComments').textContent = currentComments.length;

        // Render the comments
        renderComments();

    } catch (error) {
        console.error("Error loading comments: ", error);
        showNotification('Error loading comments: ' + error.message, 'error');
        renderEmptyCommentsTable('Error loading comments. Please try again.');
    }
}

// Render comments in the table
function renderComments() {
    const tableBody = document.getElementById('commentsTableBody');

    if (!currentComments.length) {
        renderEmptyCommentsTable();
        return;
    }

    let html = '';

    currentComments.forEach(comment => {
        const formattedDate = comment.createdAt ?
            new Date(comment.createdAt.toDate()).toLocaleDateString() : 'No date';

        const userData = usersCache[comment.userId] || { name: 'Unknown User' };
        const postTitle = postsCache[comment.postId] || 'Unknown Post';

        // Truncate comment content for display
        const truncatedContent = comment.content && comment.content.length > 100 ?
            comment.content.substring(0, 100) + '...' : comment.content;

        html += `
            <tr data-id="${comment.id}">
                <td class="checkbox-column">
                    <input type="checkbox" class="comment-checkbox" data-id="${comment.id}">
                </td>
                <td class="comment-column">
                    <div class="comment-content" id="content-${comment.id}">
                        ${truncatedContent || 'No content'}
                    </div>
                    ${comment.content && comment.content.length > 100 ?
                        `<button class="expand-comment" onclick="toggleCommentContent('${comment.id}')">
                            <span id="toggle-text-${comment.id}">Show more</span>
                        </button>` : ''
                    }
                </td>
                <td class="user-column">
                    <div class="user-info">
                        <img src="https://ui-avatars.com/api/?name=${encodeURIComponent(userData.name)}&background=4361ee&color=fff"
                             alt="${userData.name}" class="user-avatar">
                        <div>
                            <div class="user-name">${userData.name}</div>
                            <span class="user-id">${comment.userId}</span>
                        </div>
                    </div>
                </td>
                <td class="votes-column">
                    <div class="votes-container">
                        <div class="vote-item vote-up">
                            <i class="fas fa-thumbs-up"></i>
                            <span>${comment.upvotes || 0}</span>
                        </div>
                        <div class="vote-item vote-down">
                            <i class="fas fa-thumbs-down"></i>
                            <span>${comment.downvotes || 0}</span>
                        </div>
                    </div>
                </td>
                <td class="post-column">
                    <a href="posts.html" class="post-link" title="${postTitle}">
                        ${postTitle}
                    </a>
                    <div class="post-id">${comment.postId}</div>
                </td>
                <td class="date-column">
                    <span class="post-date">${formattedDate}</span>
                </td>
                <td class="actions-column">
                    <div class="post-actions">
                        <button class="action-btn delete-btn" onclick="showDeleteCommentsModal('${comment.id}')">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    });

    tableBody.innerHTML = html;

    // Add event listeners to checkboxes
    document.querySelectorAll('.comment-checkbox').forEach(checkbox => {
        checkbox.addEventListener('change', updateSelectedComments);
    });
}

// Toggle comment content display
window.toggleCommentContent = function(commentId) {
    const contentDiv = document.getElementById(`content-${commentId}`);
    const toggleText = document.getElementById(`toggle-text-${commentId}`);
    const comment = currentComments.find(c => c.id === commentId);

    if (contentDiv.classList.contains('expanded')) {
        // Collapse
        contentDiv.classList.remove('expanded');
        contentDiv.textContent = comment.content.substring(0, 100) + '...';
        toggleText.textContent = 'Show more';
    } else {
        // Expand
        contentDiv.classList.add('expanded');
        contentDiv.textContent = comment.content;
        toggleText.textContent = 'Show less';
    }
};

// Show comments loading state
function showCommentsLoading() {
    const tableBody = document.getElementById('commentsTableBody');
    tableBody.innerHTML = `
        <tr class="loading-row">
            <td colspan="7">
                <div class="loading-spinner">
                    <i class="fas fa-circle-notch fa-spin"></i>
                    <span>Loading comments...</span>
                </div>
            </td>
        </tr>
    `;
}

// Show empty comments table message
function renderEmptyCommentsTable(message = 'No comments found') {
    const tableBody = document.getElementById('commentsTableBody');
    tableBody.innerHTML = `
        <tr class="empty-row">
            <td colspan="7" class="text-center">
                <div class="empty-state">
                    <i class="fas fa-comments"></i>
                    <p>${message}</p>
                </div>
            </td>
        </tr>
    `;

    // Update counts
    document.getElementById('showing').textContent = '0';
    document.getElementById('totalComments').textContent = '0';
    document.getElementById('deleteSelectedBtn').disabled = true;
}

// Toggle select all comments
function toggleSelectAllComments() {
    const selectAll = document.getElementById('selectAll');
    const checkboxes = document.querySelectorAll('.comment-checkbox');

    checkboxes.forEach(checkbox => {
        checkbox.checked = selectAll.checked;
        const commentId = checkbox.getAttribute('data-id');

        if (selectAll.checked) {
            selectedComments.add(commentId);
        } else {
            selectedComments.delete(commentId);
        }
    });

    updateDeleteCommentsButton();
}

// Update selected comments tracking
function updateSelectedComments() {
    selectedComments.clear();

    document.querySelectorAll('.comment-checkbox:checked').forEach(checkbox => {
        selectedComments.add(checkbox.getAttribute('data-id'));
    });

    // Update the "select all" checkbox
    const allChecked = document.querySelectorAll('.comment-checkbox:checked').length ===
                      document.querySelectorAll('.comment-checkbox').length;
    document.getElementById('selectAll').checked = allChecked && document.querySelectorAll('.comment-checkbox').length > 0;

    updateDeleteCommentsButton();
}

// Update delete button state for comments
function updateDeleteCommentsButton() {
    const deleteBtn = document.getElementById('deleteSelectedBtn');
    deleteBtn.disabled = selectedComments.size === 0;

    if (selectedComments.size > 0) {
        deleteBtn.innerHTML = `<i class="fas fa-trash"></i> Delete (${selectedComments.size})`;
    } else {
        deleteBtn.innerHTML = `<i class="fas fa-trash"></i> Delete Selected`;
    }
}

// Show delete confirmation modal for comments
function showDeleteCommentsModal(commentId) {
    const modal = document.getElementById('deleteModal');

    if (commentId) {
        // Single comment delete
        selectedComments.clear();
        selectedComments.add(commentId);
        document.getElementById('deleteCount').textContent = 'this comment';
    } else {
        // Multiple comments delete
        document.getElementById('deleteCount').textContent = `${selectedComments.size} comments`;
    }

    modal.classList.add('show');
}

// Delete selected comments
async function deleteSelectedComments() {
    try {
        const commentIdsToDelete = Array.from(selectedComments);
        hideDeleteModal();
        showNotification(`Deleting ${commentIdsToDelete.length} comment(s)...`, 'info');

        // Delete each comment
        for (const commentId of commentIdsToDelete) {
            await deleteDoc(doc(db, "comments", commentId));
        }

        showNotification(`${commentIdsToDelete.length} comment(s) deleted successfully`, 'success');

        // Refresh comments list
        loadComments();

        // Clear selection
        selectedComments.clear();
        updateDeleteCommentsButton();

    } catch (error) {
        console.error("Error deleting comments: ", error);
        showNotification('Error deleting comments: ' + error.message, 'error');
    }
}

// Load previous comments page
function loadPreviousCommentsPage() {
    if (currentCommentsPage > 1) {
        currentCommentsPage -= 2; // Go back 2 pages, then loadComments will add 1
        loadComments(true);
    }
}

// Load next comments page
function loadNextCommentsPage() {
    loadComments(true);
}

// Search comments
function searchComments() {
    loadComments(false);
}

// Apply comments filters
function applyCommentsFilters() {
    loadComments(false);
}

// Make the functions globally accessible
window.showDeleteCommentsModal = showDeleteCommentsModal;

// Users page variables
let currentUsers = [];
let lastVisibleUser = null;
let usersPerPage = 20;
let currentUsersPage = 1;
let selectedUsers = new Set();
let currentUserAction = null; // For ban/unban actions

// Initialize the users page
function initUsersPage() {
    if (!document.getElementById('usersTableBody')) return;

    // Set up event listeners
    document.getElementById('selectAll').addEventListener('change', toggleSelectAllUsers);
    document.getElementById('prevPage').addEventListener('click', loadPreviousUsersPage);
    document.getElementById('nextPage').addEventListener('click', loadNextUsersPage);
    document.getElementById('searchButton').addEventListener('click', searchUsers);
    document.getElementById('deleteSelectedBtn').addEventListener('click', showDeleteUsersModal);
    document.getElementById('cancelDelete').addEventListener('click', hideDeleteModal);
    document.getElementById('confirmDelete').addEventListener('click', deleteSelectedUsers);
    document.querySelector('.close-modal').addEventListener('click', hideDeleteModal);

    // Filter change listeners
    document.getElementById('statusFilter').addEventListener('change', applyUsersFilters);

    // Ban modal event listeners
    document.getElementById('confirmBan').addEventListener('click', confirmBanUnbanUser);

    // Load initial users
    loadUsers();
}

// Load users from Firestore
async function loadUsers(isNextPage = false) {
    try {
        showUsersLoading();

        const statusFilter = document.getElementById('statusFilter').value;
        const searchTerm = document.getElementById('searchUsers').value.toLowerCase();

        // Build the query
        let usersQuery = collection(db, "users");
        let constraints = [];

        // Add status filter if specified
        if (statusFilter === 'active') {
            constraints.push(where("status", "!=", "banned"));
        } else if (statusFilter === 'banned') {
            constraints.push(where("status", "==", "banned"));
        }

        // Always order by created date (newest first)
        constraints.push(orderBy("createdAt", "desc"));

        // Add pagination
        if (isNextPage && lastVisibleUser) {
            constraints.push(startAfter(lastVisibleUser));
        } else {
            // Reset pagination when it's not "next page"
            currentUsersPage = 1;
        }

        // Apply limit
        constraints.push(limit(usersPerPage));

        // Execute query
        const q = query(usersQuery, ...constraints);
        const querySnapshot = await getDocs(q);

        // Process results
        currentUsers = [];

        if (querySnapshot.empty) {
            if (isNextPage) {
                // No more users to load
                document.getElementById('nextPage').disabled = true;
                showNotification('No more users to load', 'info');
                return;
            }
            // No users at all
            renderEmptyUsersTable();
            return;
        }

        // Store last visible doc for pagination
        lastVisibleUser = querySnapshot.docs[querySnapshot.docs.length - 1];

        // Process users
        querySnapshot.forEach((doc) => {
            const user = { id: doc.id, ...doc.data() };

            // If search term is provided, filter locally
            if (searchTerm) {
                const name = user.name?.toLowerCase() || '';
                const email = user.email?.toLowerCase() || '';

                if (!(name.includes(searchTerm) || email.includes(searchTerm))) {
                    return; // Skip this user as it doesn't match the search
                }
            }

            currentUsers.push(user);
        });

        // Enable/disable pagination
        document.getElementById('nextPage').disabled = querySnapshot.size < usersPerPage;
        document.getElementById('prevPage').disabled = currentUsersPage === 1;

        // Update page info
        if (isNextPage) {
            currentUsersPage++;
        }
        document.getElementById('currentPage').textContent = `Page ${currentUsersPage}`;

        // Update showing/total and stats
        document.getElementById('showing').textContent = currentUsers.length;
        updateUserStats();

        // Render the users
        renderUsers();

    } catch (error) {
        console.error("Error loading users: ", error);
        showNotification('Error loading users: ' + error.message, 'error');
        renderEmptyUsersTable('Error loading users. Please try again.');
    }
}

// Update user statistics in header
function updateUserStats() {
    const totalUsers = currentUsers.length;
    const activeUsers = currentUsers.filter(user => user.status !== 'banned').length;
    const bannedUsers = currentUsers.filter(user => user.status === 'banned').length;

    document.getElementById('totalUsers').textContent = totalUsers;
    document.getElementById('activeUsers').textContent = activeUsers;
    document.getElementById('bannedUsers').textContent = bannedUsers;
}

// Render users in the table
function renderUsers() {
    const tableBody = document.getElementById('usersTableBody');

    if (!currentUsers.length) {
        renderEmptyUsersTable();
        return;
    }

    let html = '';

    currentUsers.forEach(user => {
        const formattedDate = user.createdAt ?
            new Date(user.createdAt.toDate()).toLocaleDateString() : 'No date';

        const userStatus = user.status === 'banned' ? 'banned' : 'active';
        const statusClass = userStatus === 'banned' ? 'status-banned' : 'status-active';

        html += `
            <tr data-id="${user.id}">
                <td class="checkbox-column">
                    <input type="checkbox" class="user-checkbox" data-id="${user.id}">
                </td>
                <td class="user-column">
                    <div class="user-profile-cell">
                        <img src="https://ui-avatars.com/api/?name=${encodeURIComponent(user.name || 'User')}&background=4361ee&color=fff"
                             alt="${user.name}" class="user-avatar">
                        <div class="user-details">
                            <div class="user-name">${user.name || 'No Name'}</div>
                            <div class="user-id">${user.id}</div>
                        </div>
                    </div>
                </td>
                <td class="email-column">
                    <div class="user-email">${user.email || 'No Email'}</div>
                </td>
                <td class="date-column">
                    <span class="post-date">${formattedDate}</span>
                </td>
                <td class="status-column">
                    <span class="status-badge ${statusClass}">${userStatus.charAt(0).toUpperCase() + userStatus.slice(1)}</span>
                </td>
                <td class="actions-column">
                    <div class="post-actions">
                        ${userStatus === 'banned' ?
                            `<button class="action-btn unban-btn" onclick="showBanModal('${user.id}', 'unban')" title="Unban User">
                                <i class="fas fa-check"></i>
                            </button>` :
                            `<button class="action-btn ban-btn" onclick="showBanModal('${user.id}', 'ban')" title="Ban User">
                                <i class="fas fa-ban"></i>
                            </button>`
                        }
                        <button class="action-btn delete-btn" onclick="showDeleteUsersModal('${user.id}')" title="Delete User">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    });

    tableBody.innerHTML = html;

    // Add event listeners to checkboxes
    document.querySelectorAll('.user-checkbox').forEach(checkbox => {
        checkbox.addEventListener('change', updateSelectedUsers);
    });
}

// Show users loading state
function showUsersLoading() {
    const tableBody = document.getElementById('usersTableBody');
    tableBody.innerHTML = `
        <tr class="loading-row">
            <td colspan="6">
                <div class="loading-spinner">
                    <i class="fas fa-circle-notch fa-spin"></i>
                    <span>Loading users...</span>
                </div>
            </td>
        </tr>
    `;
}

// Show empty users table message
function renderEmptyUsersTable(message = 'No users found') {
    const tableBody = document.getElementById('usersTableBody');
    tableBody.innerHTML = `
        <tr class="empty-row">
            <td colspan="6" class="text-center">
                <div class="empty-state">
                    <i class="fas fa-users"></i>
                    <p>${message}</p>
                </div>
            </td>
        </tr>
    `;

    // Update counts
    document.getElementById('showing').textContent = '0';
    document.getElementById('totalUsers').textContent = '0';
    document.getElementById('activeUsers').textContent = '0';
    document.getElementById('bannedUsers').textContent = '0';
    document.getElementById('deleteSelectedBtn').disabled = true;
}

// Toggle select all users
function toggleSelectAllUsers() {
    const selectAll = document.getElementById('selectAll');
    const checkboxes = document.querySelectorAll('.user-checkbox');

    checkboxes.forEach(checkbox => {
        checkbox.checked = selectAll.checked;
        const userId = checkbox.getAttribute('data-id');

        if (selectAll.checked) {
            selectedUsers.add(userId);
        } else {
            selectedUsers.delete(userId);
        }
    });

    updateDeleteUsersButton();
}

// Update selected users tracking
function updateSelectedUsers() {
    selectedUsers.clear();

    document.querySelectorAll('.user-checkbox:checked').forEach(checkbox => {
        selectedUsers.add(checkbox.getAttribute('data-id'));
    });

    // Update the "select all" checkbox
    const allChecked = document.querySelectorAll('.user-checkbox:checked').length ===
                      document.querySelectorAll('.user-checkbox').length;
    document.getElementById('selectAll').checked = allChecked && document.querySelectorAll('.user-checkbox').length > 0;

    updateDeleteUsersButton();
}

// Update delete button state for users
function updateDeleteUsersButton() {
    const deleteBtn = document.getElementById('deleteSelectedBtn');
    deleteBtn.disabled = selectedUsers.size === 0;

    if (selectedUsers.size > 0) {
        deleteBtn.innerHTML = `<i class="fas fa-trash"></i> Delete (${selectedUsers.size})`;
    } else {
        deleteBtn.innerHTML = `<i class="fas fa-trash"></i> Delete Selected`;
    }
}

// Show ban/unban confirmation modal
window.showBanModal = function(userId, action) {
    const modal = document.getElementById('banModal');
    const user = currentUsers.find(u => u.id === userId);

    currentUserAction = { userId, action };

    if (action === 'ban') {
        document.getElementById('banModalTitle').textContent = 'Confirm Ban';
        document.getElementById('banModalMessage').textContent = `Are you sure you want to ban ${user?.name || 'this user'}?`;
        document.getElementById('banModalWarning').textContent = 'This will prevent the user from accessing the platform.';
        document.getElementById('banButtonText').textContent = 'Ban User';
        document.getElementById('confirmBan').className = 'btn btn-warning';
        document.getElementById('confirmBan').innerHTML = '<i class="fas fa-ban"></i> Ban User';
    } else {
        document.getElementById('banModalTitle').textContent = 'Confirm Unban';
        document.getElementById('banModalMessage').textContent = `Are you sure you want to unban ${user?.name || 'this user'}?`;
        document.getElementById('banModalWarning').textContent = 'This will restore the user\'s access to the platform.';
        document.getElementById('banButtonText').textContent = 'Unban User';
        document.getElementById('confirmBan').className = 'btn btn-success';
        document.getElementById('confirmBan').innerHTML = '<i class="fas fa-check"></i> Unban User';
    }

    modal.classList.add('show');
};

// Hide ban modal
window.hideBanModal = function() {
    const modal = document.getElementById('banModal');
    modal.classList.remove('show');
    currentUserAction = null;
};

// Confirm ban/unban user
async function confirmBanUnbanUser() {
    if (!currentUserAction) return;

    try {
        hideBanModal();
        const { userId, action } = currentUserAction;

        const newStatus = action === 'ban' ? 'banned' : 'active';
        const actionText = action === 'ban' ? 'Banning' : 'Unbanning';

        showNotification(`${actionText} user...`, 'info');

        // Update user status in Firestore
        await updateDoc(doc(db, "users", userId), {
            status: newStatus,
            lastModified: serverTimestamp()
        });

        showNotification(`User ${action === 'ban' ? 'banned' : 'unbanned'} successfully`, 'success');

        // Refresh users list
        loadUsers();

    } catch (error) {
        console.error(`Error ${currentUserAction?.action}ning user: `, error);
        showNotification(`Error ${currentUserAction?.action}ning user: ` + error.message, 'error');
    }

    currentUserAction = null;
}

// Show delete confirmation modal for users
function showDeleteUsersModal(userId) {
    const modal = document.getElementById('deleteModal');

    if (userId) {
        // Single user delete
        selectedUsers.clear();
        selectedUsers.add(userId);
        document.getElementById('deleteCount').textContent = 'this user';
    } else {
        // Multiple users delete
        document.getElementById('deleteCount').textContent = `${selectedUsers.size} users`;
    }

    modal.classList.add('show');
}

// Delete selected users
async function deleteSelectedUsers() {
    try {
        const userIdsToDelete = Array.from(selectedUsers);
        hideDeleteModal();
        showNotification(`Deleting ${userIdsToDelete.length} user(s)...`, 'info');

        // Delete each user and their comments
        for (const userId of userIdsToDelete) {
            // First, delete all comments by this user
            const commentsQuery = query(collection(db, "comments"), where("userId", "==", userId));
            const commentsSnapshot = await getDocs(commentsQuery);

            // Delete all user's comments
            for (const commentDoc of commentsSnapshot.docs) {
                await deleteDoc(doc(db, "comments", commentDoc.id));
            }

            // Then delete the user
            await deleteDoc(doc(db, "users", userId));
        }

        showNotification(`${userIdsToDelete.length} user(s) and their comments deleted successfully`, 'success');

        // Refresh users list
        loadUsers();

        // Clear selection
        selectedUsers.clear();
        updateDeleteUsersButton();

    } catch (error) {
        console.error("Error deleting users: ", error);
        showNotification('Error deleting users: ' + error.message, 'error');
    }
}

// Load previous users page
function loadPreviousUsersPage() {
    if (currentUsersPage > 1) {
        currentUsersPage -= 2; // Go back 2 pages, then loadUsers will add 1
        loadUsers(true);
    }
}

// Load next users page
function loadNextUsersPage() {
    loadUsers(true);
}

// Search users
function searchUsers() {
    loadUsers(false);
}

// Apply users filters
function applyUsersFilters() {
    loadUsers(false);
}

// Make the functions globally accessible
window.showDeleteUsersModal = showDeleteUsersModal;

// Global variable to track if we're editing or creating a new post
let currentPostId = null;

// Initialize the addpost page
async function initAddPostPage() {
    // Check if we're editing an existing post by looking for id parameter in URL
    const urlParams = new URLSearchParams(window.location.search);
    const postId = urlParams.get('id');

    if (postId) {
        currentPostId = postId;
        try {
            // Show loading message
            showNotification('Loading post data...', 'info');

            // Get the post data from Firestore
            const postDoc = await getDoc(doc(db, "Posts", postId));

            if (postDoc.exists()) {
                // Load post data into the form
                loadPostData(postDoc.data());

                // Update page title and button text
                document.querySelector('.page-title').textContent = 'Edit Post';
                document.querySelector('.btn-primary').innerHTML = '<i class="fas fa-save"></i> Update Post';

                showNotification('Post loaded successfully!', 'success');
            } else {
                showNotification('Post not found!', 'error');
                console.error("No post found with ID:", postId);
            }
        } catch (error) {
            console.error("Error loading post:", error);
            showNotification('Error loading post: ' + error.message, 'error');
        }
    }
}

// Load post data into the form
function loadPostData(postData) {
    // Basic fields
    document.getElementById("postTitle").value = postData.title || '';
    document.getElementById("postSlug").value = postData.slug || '';
    document.getElementById("postExcerpt").value = postData.excerpt || '';
    document.getElementById("postCategory").value = postData.category || '';
    document.getElementById("postTags").value = postData.tags ? postData.tags.join(', ') : '';
    document.getElementById("postAuthor").value = postData.author || '';
    document.getElementById("publishDate").value = postData.publishDate || '';
    document.getElementById("publishTime").value = postData.publishTime || '';
    document.getElementById("postStatus").value = postData.status || 'draft';
    document.getElementById("commentsEnabled").checked = postData.commentsEnabled !== false;

    // Set Quill editor content
    if (typeof quill !== 'undefined' && postData.content) {
        quill.root.innerHTML = postData.content;
        document.getElementById("postContent").value = postData.content;
    }

    // Handle featured image
    if (postData.featuredImage) {
        // Check if it's a storage URL or external URL
        if (postData.featuredImage.includes('firebasestorage.googleapis.com')) {
            // It's from Firebase Storage, show in preview
            document.getElementById("imagePreview").innerHTML = `<img src="${postData.featuredImage}" alt="Featured Image Preview">`;
        } else {
            // It's an external URL
            // Switch to URL input
            document.querySelectorAll('.toggle-btn').forEach(btn => {
                btn.classList.remove('active');
            });
            document.querySelector('[data-toggle="url"]').classList.add('active');

            document.querySelectorAll('.image-input').forEach(input => {
                input.classList.remove('active');
            });
            document.querySelector('.url-input').classList.add('active');

            // Set the URL
            document.getElementById("featuredImageUrl").value = postData.featuredImage;
            document.getElementById("imagePreview").innerHTML = `<img src="${postData.featuredImage}" alt="Featured Image Preview">`;
        }
    }
}

async function AddPost(){
    try {
        let featuredImageFinalUrl = "";

        // Get form values
        const postTitle = document.getElementById("postTitle").value;//text Input
        const postSlug = document.getElementById("postSlug").value;//text Input
        const postContent = document.getElementById("postContent").value;//quill js text area
        const postExcerpt = document.getElementById("postExcerpt").value; //textarea
        const featuredImageFile = document.getElementById("featuredImageFile").files[0];//file object
        const featuredImageUrl = document.getElementById("featuredImageUrl").value;//textInput
        const postCategory = document.getElementById("postCategory").value;//select
        const postTags = document.getElementById("postTags").value;//textInput
        const postAuthor = document.getElementById("postAuthor").value;//textInput
        const publishDate = document.getElementById("publishDate").value;//date input
        const publishTime = document.getElementById("publishTime").value;//time field
        const postStatus = document.getElementById("postStatus").value;//select
        const commentsEnabled = document.getElementById("commentsEnabled").checked;//check toggle

        // Validate required fields
        if (!postTitle.trim()) {
            showNotification('Please enter a post title', 'error');
            return;
        }
        if (!postContent.trim()) {
            showNotification('Please enter post content', 'error');
            return;
        }
        if (!postCategory) {
            showNotification('Please select a category', 'error');
            return;
        }

        // Show loading notification
        const isEditing = !!currentPostId;
        showNotification(isEditing ? 'Updating post...' : 'Publishing post...', 'info');

        // Handle featured image
        const activeImageInput = document.querySelector('.image-input.active');
        const isFileUpload = activeImageInput.classList.contains('upload-input');

        // Check if we need to upload a new image
        let shouldUpdateImage = false;

        if (isFileUpload && featuredImageFile) {
            shouldUpdateImage = true;
            // Upload file to Firebase Storage
            const storageRef = ref(storage, `featured-images/${Date.now()}_${featuredImageFile.name}`);
            const snapshot = await uploadBytes(storageRef, featuredImageFile);
            featuredImageFinalUrl = await getDownloadURL(snapshot.ref);
        } else if (!isFileUpload && featuredImageUrl.trim()) {
            // Use provided URL
            shouldUpdateImage = true;
            featuredImageFinalUrl = featuredImageUrl.trim();
        }

        // Process tags - convert comma-separated string to array
        const tagsArray = postTags.trim()
            ? postTags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0)
            : [];

        // Create the post data object
        const postData = {
            title: postTitle.trim(),
            slug: postSlug.trim(),
            content: postContent,
            excerpt: postExcerpt.trim(),
            category: postCategory,
            tags: tagsArray, // Store as array
            author: postAuthor.trim(),
            publishDate: publishDate,
            publishTime: publishTime,
            status: postStatus,
            commentsEnabled: commentsEnabled,
            totalReads:0
        };

        // Only update the image if a new one was provided
        if (shouldUpdateImage) {
            postData.featuredImage = featuredImageFinalUrl;
        }

        // Add or update the post in Firestore
        if (isEditing) {
            // Update existing post
            await updateDoc(doc(db, "Posts", currentPostId), postData);
            showNotification('Post updated successfully!', 'success');

            // Optional: Redirect back to posts page
            setTimeout(() => {
                window.location.href = 'posts.html';
            }, 1500);
        } else {
            // Create new post
            // Add timestamp for new posts
            postData.createdOn = serverTimestamp();

            const docRef = await addDoc(collection(db, "Posts"), postData);

            // Show success notification
            showNotification('Post published successfully!', 'success');

            // Reset form or redirect
            document.getElementById("addPostForm").reset();

            // Clear Quill editor if it exists
            if (typeof quill !== 'undefined') {
                quill.setContents([]);
            }

            // Clear image preview
            document.getElementById("imagePreview").innerHTML = '';

            console.log("Document written with ID: ", docRef.id);
        }

    } catch (error) {
        console.error("Error adding/updating post: ", error);
        showNotification('Error: ' + error.message, 'error');
    }
}// Show notification function
function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
        <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
        ${message}
    `;

    document.body.appendChild(notification);

    // Show notification
    setTimeout(() => notification.classList.add('show'), 100);

    // Hide notification after 3 seconds
    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// Dashboard initialization and data loading
async function initDashboard() {
    if (!document.querySelector('.card-grid')) return;

    try {
        // Load dashboard statistics
        await loadDashboardStats();
        await loadRecentPosts();
    } catch (error) {
        console.error('Error initializing dashboard:', error);
        showNotification('Failed to load dashboard data', 'error');
    }
}

async function loadDashboardStats() {
    try {
        // Get total posts count
        const postsSnapshot = await getDocs(collection(db, 'Posts'));
        const totalPosts = postsSnapshot.size;

        // Calculate total views from all posts
        let totalViews = 0;
        postsSnapshot.forEach(doc => {
            const postData = doc.data();
            totalViews += postData.totalReads || 0;
        });

        // Get total comments count
        const commentsSnapshot = await getDocs(collection(db, 'comments'));
        const totalComments = commentsSnapshot.size;

        // Update the UI with real data
        updateStatsCards(totalViews, totalPosts, totalComments);

    } catch (error) {
        console.error('Error loading dashboard stats:', error);
        showNotification('Failed to load statistics', 'error');
    }
}

function updateStatsCards(totalViews, totalPosts, totalComments) {
    // Update Total Views card
    const viewsCard = document.querySelector('.card:nth-child(1) .stat-number');
    if (viewsCard) {
        viewsCard.textContent = totalViews.toLocaleString();
    }

    // Update Total Posts card
    const postsCard = document.querySelector('.card:nth-child(2) .stat-number');
    if (postsCard) {
        postsCard.textContent = totalPosts.toLocaleString();
    }

    // Update Comments card
    const commentsCard = document.querySelector('.card:nth-child(3) .stat-number');
    if (commentsCard) {
        commentsCard.textContent = totalComments.toLocaleString();
    }

    // Update progress bars and text with calculated percentages
    updateProgressBars(totalViews, totalPosts, totalComments);
}

function updateProgressBars(totalViews, totalPosts, totalComments) {
    // Calculate daily target for views (assuming 500 daily target)
    const dailyViewsTarget = 500;
    const viewsProgress = Math.min((totalViews % dailyViewsTarget) / dailyViewsTarget * 100, 100);

    // Update views progress
    const viewsProgressBar = document.querySelector('.card:nth-child(1) .progress-value');
    const viewsProgressText = document.querySelector('.card:nth-child(1) .progress-label span:last-child');
    if (viewsProgressBar && viewsProgressText) {
        viewsProgressBar.style.width = `${viewsProgress}%`;
        viewsProgressText.textContent = `${Math.round(viewsProgress)}%`;
    }

    // Calculate monthly target for posts (assuming 20 monthly target)
    const monthlyPostsTarget = 20;
    const postsProgress = Math.min((totalPosts % monthlyPostsTarget) / monthlyPostsTarget * 100, 100);

    // Update posts progress
    const postsProgressBar = document.querySelector('.card:nth-child(2) .progress-value');
    const postsProgressText = document.querySelector('.card:nth-child(2) .progress-label span:last-child');
    if (postsProgressBar && postsProgressText) {
        postsProgressBar.style.width = `${postsProgress}%`;
        postsProgressText.textContent = `${Math.round(postsProgress)}%`;
    }

    // Calculate engagement rate (comments per post ratio)
    const engagementRate = totalPosts > 0 ? Math.min((totalComments / totalPosts) * 10, 100) : 0;

    // Update comments engagement rate
    const commentsProgressBar = document.querySelector('.card:nth-child(3) .progress-value');
    const commentsProgressText = document.querySelector('.card:nth-child(3) .progress-label span:last-child');
    if (commentsProgressBar && commentsProgressText) {
        commentsProgressBar.style.width = `${engagementRate}%`;
        commentsProgressText.textContent = `${Math.round(engagementRate)}%`;
    }
}

async function loadRecentPosts() {
    try {
        // Get the latest 3 posts ordered by creation date
        const recentPostsQuery = query(
            collection(db, 'Posts'),
            orderBy('createdOn', 'desc'),
            limit(3)
        );

        const querySnapshot = await getDocs(recentPostsQuery);
        const recentPosts = [];

        querySnapshot.forEach(doc => {
            recentPosts.push({
                id: doc.id,
                ...doc.data()
            });
        });

        updateRecentPostsUI(recentPosts);

    } catch (error) {
        console.error('Error loading recent posts:', error);
        showNotification('Failed to load recent posts', 'error');
    }
}

function updateRecentPostsUI(posts) {
    const recentPostsList = document.querySelector('.recent-posts');
    if (!recentPostsList) return;

    // Clear existing content
    recentPostsList.innerHTML = '';

    if (posts.length === 0) {
        recentPostsList.innerHTML = '<li><div class="post-content"><div class="post-title">No posts found</div></div></li>';
        return;
    }

    posts.forEach(post => {
        const listItem = document.createElement('li');

        // Format the date
        const createdDate = post.dateCreated?.toDate ? post.dateCreated.toDate() : new Date(post.dateCreated);
        const timeAgo = getTimeAgo(createdDate);

        // Determine status
        const now = new Date();
        const publishDate = post.publishedDate?.toDate ? post.publishedDate.toDate() : new Date(post.publishedDate);

        let statusHTML = '';
        let metaText = '';

        if (post.status === 'draft') {
            statusHTML = '<i class="fas fa-pen"></i>';
            metaText = `Draft • Last edited ${timeAgo}`;
        } else if (post.status === 'scheduled' && publishDate > now) {
            statusHTML = '<i class="fas fa-clock"></i>';
            metaText = `Scheduled for ${formatDate(publishDate)}`;
        } else {
            statusHTML = '<i class="fas fa-check-circle"></i>';
            metaText = `Published ${timeAgo}`;
        }

        listItem.innerHTML = `
            <div class="post-content">
                <div class="post-title">${post.title || 'Untitled Post'}</div>
                <div class="post-meta">${metaText}</div>
            </div>
            <div class="post-status ${post.status === 'published' ? 'status-published' : ''}">
                ${statusHTML}
            </div>
        `;

        recentPostsList.appendChild(listItem);
    });
}

function getTimeAgo(date) {
    const now = new Date();
    const diffTime = Math.abs(now - date);
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
        const diffHours = Math.floor(diffTime / (1000 * 60 * 60));
        if (diffHours === 0) {
            const diffMinutes = Math.floor(diffTime / (1000 * 60));
            return diffMinutes <= 1 ? 'just now' : `${diffMinutes} minutes ago`;
        }
        return diffHours === 1 ? '1 hour ago' : `${diffHours} hours ago`;
    } else if (diffDays === 1) {
        return '1 day ago';
    } else {
        return `${diffDays} days ago`;
    }
}

function formatDate(date) {
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

// Make AddPost function globally accessible
window.AddPost = AddPost;
});
