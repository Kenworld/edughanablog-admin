import { auth, onAuthStateChanged, signInWithEmailAndPassword } from './firebase.js'
document.getElementById('loginbtn').addEventListener('click', function(event) {
    event.preventDefault(); // Prevent default form submission
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;

    if (email && password) {
        loginUser(email, password);
    } else {
        document.getElementById('error-message').textContent = 'Please enter both email and password.';
        document.querySelector('.errorContainer').style.display = 'block'; // Show error message
    }
});
function loginUser(email, password) {
    document.getElementById('loginbtn').innerHTML = '<i class="fas fa-spinner fa-spin"></i> Logging in...';
    document.getElementById('loginbtn').disabled = true;
    signInWithEmailAndPassword(auth, email, password)
  .then((userCredential) => {
    // Signed in
    const user = userCredential.user;
    window.location.href = 'dashboard.html'; // Redirect to dashboard.html after successful login
  })
  .catch((error) => {
    console.error('Error signing in:', error);
    document.getElementById('error-message').textContent = error.message;
    document.querySelector('.errorContainer').style.display = 'block'; // Show error message
    document.getElementById('loginbtn').innerHTML = 'Login to Your Account';
    document.getElementById('loginbtn').disabled = false;
  });
}
document.addEventListener('DOMContentLoaded', function() {

// Listen for authentication state changes
onAuthStateChanged(auth, (user) => {
    if (user) {
        // User is signed in, you can redirect to the dashboard or perform other actions
        console.log('User is signed in:', user);
        window.location.href = 'dashboard.html'; // Redirect to dashboard.html if already logged in
    } else {
        // User is signed out, you can show the login form or perform other actions
        console.log('No user is signed in.');
    }
});
// Ensure the error container is hidden initially
document.querySelector('.errorContainer').style.display = 'none';
// Ensure the error message is cleared initially
document.getElementById('error-message').textContent = '';
// Ensure the login button is reset to its original state
document.getElementById('loginbtn').innerHTML = 'Login to Your Account';
document.getElementById('loginbtn').disabled = false;
// Ensure the email and password fields are cleared
document.getElementById('email').value = '';
document.getElementById('password').value = '';

//Show welcome noyification
function showWelcomeNotification() {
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

});