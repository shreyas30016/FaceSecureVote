/**
 * Navigation utilities and route guards
 */

function requireAuth() {
    if (!sessionStorage.getItem('fsv_auth_verified')) {
        window.location.href = 'index.html';
        return false;
    }
    return true;
}

function verifyElectionOpen() {
    if (typeof isElActive === 'function' && !isElActive()) {
        alert("The election is currently not active.");
        window.location.href = 'index.html';
        return false;
    }
    return true;
}

// Global error handler redirection to index
window.addEventListener('error', function(e) {
    if (e.message.indexOf('NS_ERROR_') !== -1) {
        console.error("Browser specific error caught in navigation: ", e);
    }
});
