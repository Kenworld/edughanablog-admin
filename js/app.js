 // Toggle sidebar
        const toggleSidebar = document.querySelector('.toggle-sidebar');
        const sidebar = document.querySelector('.sidebar');

        toggleSidebar.addEventListener('click', function() {
            sidebar.classList.toggle('collapsed');
        });

        // Toggle dark mode
        const modeToggle = document.querySelector('.mode-toggle');
        const body = document.body;

        modeToggle.addEventListener('click', function() {
            body.classList.toggle('dark-mode');

            // Change icon based on mode
            if (body.classList.contains('dark-mode')) {
                modeToggle.innerHTML = '<i class="fas fa-sun"></i>';
            } else {
                modeToggle.innerHTML = '<i class="fas fa-moon"></i>';
            }
        });

        // Mobile sidebar toggle
        const mobileToggle = document.querySelector('.toggle-sidebar');

        mobileToggle.addEventListener('click', function() {
            if (window.innerWidth < 992) {
                sidebar.classList.toggle('show');
            }
        });

        // Close sidebar when clicking outside on mobile
        document.addEventListener('click', function(e) {
            if (window.innerWidth < 992 && !sidebar.contains(e.target) &&
                !mobileToggle.contains(e.target) && sidebar.classList.contains('show')) {
                sidebar.classList.remove('show');
            }
        });

        // Initialize dark mode icon
        if (body.classList.contains('dark-mode')) {
            modeToggle.innerHTML = '<i class="fas fa-sun"></i>';
        }

        // Blog Post Form Functionality
        document.addEventListener('DOMContentLoaded', function() {
            // Initialize Quill Editor
            if (document.getElementById('quillEditor')) {
                const quill = new Quill('#quillEditor', {
                    theme: 'snow',
                    modules: {
                        toolbar: [
                            [{ 'header': [1, 2, 3, 4, 5, 6, false] }],
                            ['bold', 'italic', 'underline', 'strike'],
                            [{ 'color': [] }, { 'background': [] }],
                            [{ 'list': 'ordered'}, { 'list': 'bullet' }],
                            [{ 'align': [] }],
                            ['link', 'image', 'video'],
                            ['clean']
                        ]
                    },
                    placeholder: 'Write your blog post content here...'
                });

                // Sync Quill content with hidden textarea
                quill.on('text-change', function() {
                    document.getElementById('postContent').value = quill.root.innerHTML;
                });
            }

            // Auto-generate slug from title
            const titleInput = document.getElementById('postTitle');
            const slugInput = document.getElementById('postSlug');

            if (titleInput && slugInput) {
                titleInput.addEventListener('input', function() {
                    const title = this.value;
                    const slug = title.toLowerCase()
                        .replace(/[^a-z0-9 -]/g, '')
                        .replace(/\s+/g, '-')
                        .replace(/-+/g, '-')
                        .trim('-');
                    slugInput.value = slug;
                });
            }

            // Image input toggle functionality
            const toggleButtons = document.querySelectorAll('.toggle-btn');
            const imageInputs = document.querySelectorAll('.image-input');

            toggleButtons.forEach(button => {
                button.addEventListener('click', function() {
                    const toggleType = this.getAttribute('data-toggle');

                    // Update button states
                    toggleButtons.forEach(btn => btn.classList.remove('active'));
                    this.classList.add('active');

                    // Update input visibility
                    imageInputs.forEach(input => input.classList.remove('active'));
                    document.querySelector(`.${toggleType}-input`).classList.add('active');
                });
            });

            // Image preview functionality
            const fileInput = document.getElementById('featuredImageFile');
            const urlInput = document.getElementById('featuredImageUrl');
            const imagePreview = document.getElementById('imagePreview');

            function showImagePreview(src) {
                imagePreview.innerHTML = `<img src="${src}" alt="Featured Image Preview">`;
            }

            if (fileInput) {
                fileInput.addEventListener('change', function() {
                    const file = this.files[0];
                    if (file) {
                        const reader = new FileReader();
                        reader.onload = function(e) {
                            showImagePreview(e.target.result);
                        };
                        reader.readAsDataURL(file);
                    }
                });
            }

            if (urlInput) {
                urlInput.addEventListener('input', function() {
                    const url = this.value;
                    if (url && isValidImageUrl(url)) {
                        showImagePreview(url);
                    } else {
                        imagePreview.innerHTML = '';
                    }
                });
            }

            function isValidImageUrl(url) {
                return /\.(jpg|jpeg|png|gif|webp)$/i.test(url);
            }

            // Initialize Bootstrap Datepicker
            if (document.getElementById('publishDate')) {
                $('#publishDate').datepicker({
                    format: 'yyyy-mm-dd',
                    autoclose: true,
                    todayHighlight: true,
                    orientation: 'bottom auto'
                });
            }

            // Form submission
            const form = document.getElementById('addPostForm');
            if (form) {
                form.addEventListener('submit', function(e) {
                    e.preventDefault();

                    // Update Quill content to hidden textarea before submission
                    if (typeof quill !== 'undefined') {
                        document.getElementById('postContent').value = quill.root.innerHTML;
                    }

                    // Call the AddPost function from dashboard.js
                    if (typeof window.AddPost === 'function') {
                        window.AddPost();
                    } else {
                        console.error('AddPost function not found');
                        showNotification('Error: Post submission function not available', 'error');
                    }
                });
            }

            // Save draft functionality
            window.saveDraft = function() {
                // Update Quill content to hidden textarea before submission
                if (typeof quill !== 'undefined') {
                    document.getElementById('postContent').value = quill.root.innerHTML;
                }
                
                // Set status to draft
                document.getElementById('postStatus').value = 'draft';
                
                // Call the AddPost function from dashboard.js
                if (typeof window.AddPost === 'function') {
                    window.AddPost();
                } else {
                    console.error('AddPost function not found');
                    showNotification('Error: Save draft function not available', 'error');
                }
            };            // Notification system
            function showNotification(message, type = 'info') {
                const notification = document.createElement('div');
                notification.className = `notification ${type}`;
                notification.innerHTML = `
                    <i class="fas fa-${type === 'success' ? 'check-circle' : 'info-circle'}"></i>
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
        });
