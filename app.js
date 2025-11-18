// API Configuration
const API_BASE_URL = 'http://localhost:5000/api';
let currentUser = null;
let authToken = null;
let currentQuiz = null;
let currentQuizIndex = 0;
let quizAnswers = [];
let currentInterviewId = null;

// Initialize Application
document.addEventListener('DOMContentLoaded', function() {
    checkAuthStatus();
    setupEventListeners();
});

// ==================== AUTHENTICATION ====================

function checkAuthStatus() {
    const token = localStorage.getItem('studygenie_token');
    const user = localStorage.getItem('studygenie_user');
    
    if (token && user) {
        authToken = token;
        currentUser = JSON.parse(user);
        updateUIForLoggedInUser();
        loadDashboardData();
    } else {
        showLoginModal();
    }
}

function showLoginModal() {
    const modalHTML = `
        <div class="modal-overlay" id="authModal" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.7); display: flex; align-items: center; justify-content: center; z-index: 10000;">
            <div class="modal-content glass" style="background: white; padding: 30px; border-radius: 16px; width: 90%; max-width: 400px; box-shadow: 0 20px 60px rgba(0,0,0,0.3);">
                <h2 style="text-align: center; margin-bottom: 20px; color: var(--dark); background: var(--gradient); -webkit-background-clip: text; -webkit-text-fill-color: transparent;">Welcome to StudyGenie</h2>
                <div id="loginForm">
                    <input type="text" id="loginUsername" placeholder="Username" style="width: 100%; padding: 12px; margin: 10px 0; border: 1px solid #ddd; border-radius: 8px;">
                    <input type="password" id="loginPassword" placeholder="Password" style="width: 100%; padding: 12px; margin: 10px 0; border: 1px solid #ddd; border-radius: 8px;">
                    <button onclick="login()" style="width: 100%; padding: 12px; background: var(--gradient); color: white; border: none; border-radius: 8px; margin: 10px 0; cursor: pointer; font-weight: 500;">Login</button>
                </div>
                <div id="registerForm" style="display: none;">
                    <input type="text" id="regUsername" placeholder="Username" style="width: 100%; padding: 12px; margin: 10px 0; border: 1px solid #ddd; border-radius: 8px;">
                    <input type="email" id="regEmail" placeholder="Email" style="width: 100%; padding: 12px; margin: 10px 0; border: 1px solid #ddd; border-radius: 8px;">
                    <input type="password" id="regPassword" placeholder="Password" style="width: 100%; padding: 12px; margin: 10px 0; border: 1px solid #ddd; border-radius: 8px;">
                    <button onclick="register()" style="width: 100%; padding: 12px; background: var(--gradient); color: white; border: none; border-radius: 8px; margin: 10px 0; cursor: pointer; font-weight: 500;">Register</button>
                </div>
                <p style="text-align: center; margin-top: 15px;">
                    <a href="#" id="toggleForm" onclick="toggleAuthForm(event)" style="color: var(--primary); text-decoration: none;">Don't have an account? Register</a>
                </p>
            </div>
        </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    
    // Add enter key support
    document.getElementById('loginPassword').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') login();
    });
}

function toggleAuthForm(e) {
    e.preventDefault();
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    const toggleLink = document.getElementById('toggleForm');
    
    if (loginForm.style.display !== 'none') {
        loginForm.style.display = 'none';
        registerForm.style.display = 'block';
        toggleLink.textContent = 'Already have an account? Login';
    } else {
        loginForm.style.display = 'block';
        registerForm.style.display = 'none';
        toggleLink.textContent = 'Don\'t have an account? Register';
    }
}

function login() {
    const username = document.getElementById('loginUsername').value;
    const password = document.getElementById('loginPassword').value;
    
    if (!username || !password) {
        showNotification('Please fill in all fields', 'error');
        return;
    }
    
    showLoading('Logging in...');
    
    fetch(`${API_BASE_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
    })
    .then(response => response.json())
    .then(data => {
        hideLoading();
        if (data.token) {
            authToken = data.token;
            currentUser = data.user;
            localStorage.setItem('studygenie_token', authToken);
            localStorage.setItem('studygenie_user', JSON.stringify(currentUser));
            document.getElementById('authModal').remove();
            updateUIForLoggedInUser();
            loadDashboardData();
            showNotification('Login successful!', 'success');
        } else {
            showNotification(data.message || 'Login failed', 'error');
        }
    })
    .catch(error => {
        hideLoading();
        console.error('Login error:', error);
        showNotification('Login failed. Please check your connection.', 'error');
    });
}

function register() {
    const username = document.getElementById('regUsername').value;
    const email = document.getElementById('regEmail').value;
    const password = document.getElementById('regPassword').value;
    
    if (!username || !email || !password) {
        showNotification('Please fill in all fields', 'error');
        return;
    }
    
    showLoading('Registering...');
    
    fetch(`${API_BASE_URL}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password })
    })
    .then(response => response.json())
    .then(data => {
        hideLoading();
        if (data.message === 'User created successfully') {
            showNotification('Registration successful! Please login.', 'success');
            toggleAuthForm(new Event('click'));
        } else {
            showNotification(data.message || 'Registration failed', 'error');
        }
    })
    .catch(error => {
        hideLoading();
        console.error('Registration error:', error);
        showNotification('Registration failed. Please try again.', 'error');
    });
}

function logout() {
    if (!confirm('Are you sure you want to logout?')) return;
    
    makeApiRequest('/logout', { method: 'POST' })
    .then(() => {
        localStorage.removeItem('studygenie_token');
        localStorage.removeItem('studygenie_user');
        authToken = null;
        currentUser = null;
        location.reload();
    })
    .catch(error => {
        console.error('Logout error:', error);
        // Force logout even if API fails
        localStorage.removeItem('studygenie_token');
        localStorage.removeItem('studygenie_user');
        location.reload();
    });
}

function updateUIForLoggedInUser() {
    const userAvatar = document.querySelector('.user-avatar');
    const userName = document.querySelector('.user-name');
    
    if (currentUser) {
        userAvatar.textContent = currentUser.username.charAt(0).toUpperCase();
        userName.textContent = currentUser.username;
        document.getElementById('page-title').textContent = `Welcome back, ${currentUser.username}!`;
    }
}

// ==================== API HELPER ====================

function makeApiRequest(endpoint, options = {}) {
    if (!authToken) {
        showLoginModal();
        return Promise.reject('No authentication token');
    }
    
    const defaultOptions = {
        headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json'
        }
    };
    
    const mergedOptions = { ...defaultOptions, ...options };
    if (options.body && typeof options.body !== 'string') {
        mergedOptions.body = JSON.stringify(options.body);
    }
    
    return fetch(`${API_BASE_URL}${endpoint}`, mergedOptions)
        .then(response => {
            if (response.status === 401) {
                localStorage.removeItem('studygenie_token');
                localStorage.removeItem('studygenie_user');
                showLoginModal();
                throw new Error('Unauthorized');
            }
            return response.json();
        });
}

// ==================== EVENT LISTENERS ====================

function setupEventListeners() {
    // Navigation
    document.querySelectorAll('.menu-item').forEach(item => {
        item.addEventListener('click', function() {
            const pageId = this.getAttribute('data-page');
            navigateToPage(pageId);
        });
    });
    
    // Module buttons
    document.querySelectorAll('.module-button[data-navigate]').forEach(button => {
        button.addEventListener('click', function() {
            const pageId = this.getAttribute('data-navigate');
            navigateToPage(pageId);
        });
    });
    
    // Upload button
    document.querySelector('.upload-btn')?.addEventListener('click', triggerFileUpload);
    
    // Chat
    document.getElementById('chatSendBtn')?.addEventListener('click', sendChatMessage);
    document.getElementById('chatInput')?.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') sendChatMessage();
    });
    document.getElementById('chatDocumentSelect')?.addEventListener('change', function() {
        const docName = this.options[this.selectedIndex].text;
        document.getElementById('chatDocumentName').textContent = docName || 'Select a document';
        loadChatHistory(this.value);
    });
    
    // Suggested questions
    document.querySelectorAll('.suggested-question').forEach(q => {
        q.addEventListener('click', function() {
            document.getElementById('chatInput').value = this.textContent;
            sendChatMessage();
        });
    });
    
    // Quiz
    document.getElementById('generateQuizBtn')?.addEventListener('click', generateQuiz);
    document.getElementById('quizPrevBtn')?.addEventListener('click', () => navigateQuiz(-1));
    document.getElementById('quizNextBtn')?.addEventListener('click', () => navigateQuiz(1));
    
    // Interview
    document.getElementById('startInterviewBtn')?.addEventListener('click', startInterview);
    document.getElementById('stopInterviewBtn')?.addEventListener('click', stopInterview);
    
    // Settings
    document.getElementById('saveSettingsBtn')?.addEventListener('click', saveSettings);
    document.getElementById('logoutBtn')?.addEventListener('click', logout);
    
    // Floating button
    document.getElementById('floatingBtn')?.addEventListener('click', () => navigateToPage('chat'));
    
    // Search
    document.getElementById('searchInput')?.addEventListener('input', handleSearch);
}

// ==================== NAVIGATION ====================

function navigateToPage(pageId) {
    // Update active menu item
    document.querySelectorAll('.menu-item').forEach(item => {
        item.classList.remove('active');
        if (item.getAttribute('data-page') === pageId) {
            item.classList.add('active');
        }
    });
    
    // Show page
    document.querySelectorAll('.page-content').forEach(page => {
        page.classList.remove('active');
    });
    document.getElementById(pageId)?.classList.add('active');
    
    // Update title
    updatePageTitle(pageId);
    
    // Load page data
    loadPageData(pageId);
}

function updatePageTitle(pageId) {
    const titles = {
        'dashboard': ['Welcome back, ' + (currentUser?.username || 'User') + '!', 'Your AI study assistant is ready to help you learn smarter'],
        'books': ['Study Materials', 'Upload and manage your study materials, books, and notes'],
        'chat': ['AI Chat Assistant', 'Ask questions about your study materials and get AI-powered answers'],
        'quiz': ['Quiz Generator', 'Test your knowledge with AI-generated quizzes'],
        'mock-test': ['Mock Exams', 'Simulate real exam conditions with timed tests'],
        'mock-interview': ['Interview Practice', 'Practice interviews with AI feedback on your performance'],
        'analytics': ['Learning Analytics', 'Track your progress and performance'],
        'settings': ['Settings', 'Manage your account and preferences']
    };
    
    if (titles[pageId]) {
        document.getElementById('page-title').textContent = titles[pageId][0];
        document.getElementById('page-subtitle').textContent = titles[pageId][1];
    }
}

function loadPageData(pageId) {
    switch(pageId) {
        case 'dashboard':
            loadDashboardData();
            break;
        case 'books':
            loadDocuments();
            break;
        case 'chat':
            loadChatDocuments();
            break;
        case 'quiz':
            loadQuizDocuments();
            loadSavedQuizzes();
            break;
        case 'mock-test':
            loadMockExams();
            break;
        case 'mock-interview':
            loadInterviewHistory();
            break;
        case 'analytics':
            loadAnalytics();
            break;
        case 'settings':
            loadSettings();
            break;
    }
}

// ==================== DASHBOARD ====================

function loadDashboardData() {
    makeApiRequest('/analytics')
        .then(data => {
            updateDashboardStats(data);
            displayRecentActivity(data.recent_activity);
        })
        .catch(error => console.error('Error loading dashboard:', error));
}

function updateDashboardStats(analytics) {
    const statCards = document.querySelectorAll('.stat-value');
    if (statCards.length >= 4) {
        statCards[0].textContent = analytics.total_documents || '0';
        statCards[1].textContent = analytics.total_quizzes || '0';
        statCards[2].textContent = analytics.total_interviews || '0';
        statCards[3].textContent = analytics.study_hours?.toFixed(1) || '0';
    }
    
    // Update average score
    const avgScore = analytics.average_score || 0;
    document.querySelectorAll('.stat-label')[1].innerHTML = `<i class="fas fa-chart-line"></i> Average score: ${avgScore.toFixed(0)}%`;
    
    // Update progress bars
    const progressBars = document.querySelectorAll('.progress-fill');
    if (progressBars.length >= 2) {
        setTimeout(() => {
            progressBars[1].style.width = `${avgScore}%`;
        }, 500);
    }
}

function displayRecentActivity(activities) {
    const container = document.getElementById('recentActivity');
    if (!container) return;
    
    if (!activities || activities.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 40px; color: var(--gray);">
                <i class="fas fa-history" style="font-size: 48px; margin-bottom: 15px; opacity: 0.5;"></i>
                <p>No recent activity yet. Start by uploading a document!</p>
            </div>
        `;
        return;
    }
    
    const activityHTML = activities.map(activity => {
        const icon = activity.type === 'document' ? 'file-upload' : 'check-circle';
        const color = activity.type === 'document' ? 'var(--primary)' : 'var(--secondary)';
        const timeAgo = getTimeAgo(activity.time);
        
        return `
            <div class="activity-item">
                <div class="activity-icon" style="background: ${color};">
                    <i class="fas fa-${icon}"></i>
                </div>
                <div class="activity-details">
                    <div class="activity-title">${activity.title}</div>
                    <div class="activity-time">
                        <i class="far fa-clock"></i> ${timeAgo}
                    </div>
                </div>
            </div>
        `;
    }).join('');
    
    container.innerHTML = activityHTML;
}

function getTimeAgo(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const seconds = Math.floor((now - date) / 1000);
    
    if (seconds < 60) return 'Just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)} minutes ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)} hours ago`;
    if (seconds < 604800) return `${Math.floor(seconds / 86400)} days ago`;
    return date.toLocaleDateString();
}

// ==================== DOCUMENTS ====================

function loadDocuments() {
    showLoading('Loading documents...');
    makeApiRequest('/documents')
        .then(data => {
            hideLoading();
            displayDocuments(data.documents);
        })
        .catch(error => {
            hideLoading();
            console.error('Error loading documents:', error);
        });
}

function displayDocuments(documents) {
    const booksGrid = document.getElementById('booksGrid');
    if (!booksGrid) return;
    
    if (!documents || documents.length === 0) {
        booksGrid.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; padding: 60px; color: var(--gray);">
                <i class="fas fa-book-open" style="font-size: 64px; margin-bottom: 20px; opacity: 0.3;"></i>
                <p style="font-size: 18px; margin-bottom: 20px;">No documents uploaded yet</p>
                <p>Upload your first document to get started!</p>
            </div>
        `;
        return;
    }
    
    booksGrid.innerHTML = documents.map(doc => `
        <div class="book-card">
            <div class="book-cover">
                <i class="fas fa-${getFileTypeIcon(doc.file_type)}"></i>
            </div>
            <div class="book-details">
                <div class="book-title">${doc.filename}</div>
                <div class="book-meta">
                    <div>Uploaded: ${new Date(doc.upload_date).toLocaleDateString()}</div>
                    <div>Pages: ${doc.page_count}</div>
                </div>
                <div class="book-actions">
                    <button class="book-btn read" onclick="readDocument(${doc.id})">Read</button>
                    <button class="book-btn download" onclick="downloadDocument(${doc.id})">Download</button>
                    <button class="book-btn delete" onclick="deleteDocument(${doc.id})">Delete</button>
                </div>
            </div>
        </div>
    `).join('');
}

function getFileTypeIcon(fileType) {
    const icons = {
        'pdf': 'file-pdf',
        'docx': 'file-word',
        'doc': 'file-word',
        'txt': 'file-alt'
    };
    return icons[fileType] || 'file';
}

function triggerFileUpload() {
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.pdf,.docx,.doc,.txt';
    fileInput.style.display = 'none';
    
    fileInput.addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (file) uploadDocument(file);
    });
    
    document.body.appendChild(fileInput);
    fileInput.click();
    document.body.removeChild(fileInput);
}

function uploadDocument(file) {
    const formData = new FormData();
    formData.append('file', file);
    
    showLoading('Uploading document...');
    
    fetch(`${API_BASE_URL}/upload`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${authToken}` },
        body: formData
    })
    .then(response => response.json())
    .then(data => {
        hideLoading();
        if (data.document) {
            showNotification('Document uploaded successfully!', 'success');
            loadDocuments();
            loadDashboardData();
        } else {
            showNotification(data.message || 'Upload failed', 'error');
        }
    })
    .catch(error => {
        hideLoading();
        console.error('Upload error:', error);
        showNotification('Failed to upload document.', 'error');
    });
}

function readDocument(docId) {
    showLoading('Loading document...');
    makeApiRequest(`/documents/${docId}`)
        .then(data => {
            hideLoading();
            showDocumentModal(data);
        })
        .catch(error => {
            hideLoading();
            console.error('Error loading document:', error);
        });
}

function showDocumentModal(doc) {
    const modalHTML = `
        <div class="modal-overlay" id="documentModal" onclick="closeDocumentModal(event)">
            <div class="modal-content" onclick="event.stopPropagation()" style="background: white; padding: 30px; border-radius: 16px; width: 90%; max-width: 800px; max-height: 80vh; overflow-y: auto;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                    <h2>${doc.filename}</h2>
                    <button onclick="closeDocumentModal()" style="background: none; border: none; font-size: 24px; cursor: pointer;">&times;</button>
                </div>
                <div style="white-space: pre-wrap; line-height: 1.6;">${doc.content}</div>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHTML);
}

function closeDocumentModal(event) {
    if (!event || event.target.id === 'documentModal') {
        document.getElementById('documentModal')?.remove();
    }
}

function downloadDocument(docId) {
    window.open(`${API_BASE_URL}/documents/${docId}/download`, '_blank');
}

function deleteDocument(docId) {
    if (!confirm('Are you sure you want to delete this document?')) return;
    
    showLoading('Deleting document...');
    makeApiRequest(`/documents/${docId}`, { method: 'DELETE' })
        .then(data => {
            hideLoading();
            showNotification('Document deleted successfully!', 'success');
            loadDocuments();
            loadDashboardData();
        })
        .catch(error => {
            hideLoading();
            console.error('Delete error:', error);
            showNotification('Failed to delete document.', 'error');
        });
}

// ==================== MOCK EXAMS ====================

function loadMockExams() {
    const testList = document.getElementById('testList');
    if (!testList) return;
    
    // Show the mock exam creation interface
    testList.innerHTML = `
        <div style="text-align: center; padding: 40px;">
            <i class="fas fa-clipboard-list" style="font-size: 64px; margin-bottom: 20px; color: var(--primary);"></i>
            <h3 style="margin-bottom: 15px;">Create Your First Mock Exam</h3>
            <p style="margin-bottom: 25px; color: var(--gray);">Test your knowledge with timed exams</p>
            <button class="module-button" onclick="openMockExamCreator()">
                <i class="fas fa-plus"></i> Create Mock Exam
            </button>
        </div>
    `;
}

function openMockExamCreator() {
    // Open the mock exam page in a new tab or iframe
    window.open('mock-exam.html', '_blank');
}

// ==================== CHAT ====================

function loadChatDocuments() {
    makeApiRequest('/documents')
        .then(data => {
            const select = document.getElementById('chatDocumentSelect');
            if (select && data.documents) {
                select.innerHTML = '<option value="">Choose a document...</option>' +
                    data.documents.map(doc => 
                        `<option value="${doc.id}">${doc.filename}</option>`
                    ).join('');
            }
        })
        .catch(error => console.error('Error loading chat documents:', error));
}

function loadChatHistory(docId) {
    if (!docId) return;
    
    makeApiRequest(`/chat/history/${docId}`)
        .then(data => {
            const messagesContainer = document.getElementById('chatMessages');
            messagesContainer.innerHTML = '<div class="message bot">Hello! I\'m ready to answer your questions about this document!</div>';
            
            if (data.history && data.history.length > 0) {
                data.history.forEach(item => {
                    addMessageToChat(item.question, 'user');
                    addMessageToChat(item.response, 'bot');
                });
            }
        })
        .catch(error => console.error('Error loading chat history:', error));
}

function sendChatMessage() {
    const input = document.getElementById('chatInput');
    const select = document.getElementById('chatDocumentSelect');
    const message = input.value.trim();
    const documentId = select.value;
    
    if (!message) return;
    if (!documentId) {
        showNotification('Please select a document first', 'error');
        return;
    }
    
    addMessageToChat(message, 'user');
    input.value = '';
    
    // Show typing indicator
    const typingHTML = '<div class="message bot typing" id="typing"><i class="fas fa-circle"></i><i class="fas fa-circle"></i><i class="fas fa-circle"></i></div>';
    document.getElementById('chatMessages').insertAdjacentHTML('beforeend', typingHTML);
    
    makeApiRequest('/chat', {
        method: 'POST',
        body: { document_id: parseInt(documentId), question: message }
    })
    .then(data => {
        document.getElementById('typing')?.remove();
        addMessageToChat(data.response, 'bot');
    })
    .catch(error => {
        document.getElementById('typing')?.remove();
        console.error('Chat error:', error);
        addMessageToChat('Sorry, I encountered an error. Please try again.', 'bot');
    });
}

function addMessageToChat(text, sender) {
    const messagesContainer = document.getElementById('chatMessages');
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${sender}`;
    messageDiv.textContent = text;
    messagesContainer.appendChild(messageDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

// ==================== QUIZ ====================

function loadQuizDocuments() {
    makeApiRequest('/documents')
        .then(data => {
            const select = document.getElementById('quizDocumentSelect');
            if (select && data.documents) {
                select.innerHTML = '<option value="">Choose a document...</option>' +
                    data.documents.map(doc => 
                        `<option value="${doc.id}">${doc.filename}</option>`
                    ).join('');
            }
        })
        .catch(error => console.error('Error loading quiz documents:', error));
}

function loadSavedQuizzes() {
    makeApiRequest('/quizzes')
        .then(data => {
            displaySavedQuizzes(data.quizzes);
        })
        .catch(error => console.error('Error loading quizzes:', error));
}

function displaySavedQuizzes(quizzes) {
    const container = document.getElementById('savedQuizzes');
    if (!container) return;
    
    if (!quizzes || quizzes.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 40px; color: var(--gray);">
                <p>No saved quizzes yet. Generate your first quiz!</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = quizzes.map(quiz => `
        <div class="test-item">
            <div class="test-info">
                <h3>${quiz.title}</h3>
                <p>${quiz.question_count} Questions | Difficulty: ${quiz.difficulty} | Created: ${new Date(quiz.created_at).toLocaleDateString()}</p>
            </div>
            <button class="test-btn" onclick="startQuiz(${quiz.id})">Start Quiz</button>
        </div>
    `).join('');
}

function generateQuiz() {
    const documentSelect = document.getElementById('quizDocumentSelect');
    const numQuestions = document.getElementById('quizNumQuestions').value;
    const difficulty = document.getElementById('quizDifficulty').value;
    
    if (!documentSelect.value) {
        showNotification('Please select a document first', 'error');
        return;
    }
    
    showLoading('Generating quiz... This may take a moment.');
    
    makeApiRequest('/generate-quiz', {
        method: 'POST',
        body: {
            document_id: parseInt(documentSelect.value),
            num_questions: parseInt(numQuestions),
            difficulty: difficulty
        }
    })
    .then(data => {
        hideLoading();
        if (data.questions && data.questions.length > 0) {
            showNotification('Quiz generated successfully!', 'success');
            currentQuiz = data;
            currentQuizIndex = 0;
            quizAnswers = new Array(data.questions.length).fill(null);
            displayQuiz();
        } else {
            showNotification('Failed to generate quiz. Please try again.', 'error');
        }
    })
    .catch(error => {
        hideLoading();
        console.error('Quiz generation error:', error);
        showNotification('Failed to generate quiz. Please try again.', 'error');
    });
}

function startQuiz(quizId) {
    showLoading('Loading quiz...');
    makeApiRequest(`/quizzes/${quizId}`)
        .then(data => {
            hideLoading();
            currentQuiz = data;
            currentQuizIndex = 0;
            quizAnswers = new Array(data.questions.length).fill(null);
            displayQuiz();
        })
        .catch(error => {
            hideLoading();
            console.error('Error loading quiz:', error);
        });
}

function displayQuiz() {
    document.getElementById('quizGenerator').style.display = 'none';
    document.getElementById('quizContainer').style.display = 'block';
    
    document.getElementById('quizTitle').textContent = currentQuiz.title;
    document.getElementById('quizInfo').textContent = `Question ${currentQuizIndex + 1} of ${currentQuiz.questions.length}`;
    
    updateQuizProgress();
    displayQuestion();
}

function updateQuizProgress() {
    const progress = ((currentQuizIndex + 1) / currentQuiz.questions.length) * 100;
    document.getElementById('quizProgressBar').style.width = `${progress}%`;
}

function displayQuestion() {
    const question = currentQuiz.questions[currentQuizIndex];
    const questionContent = document.getElementById('quizQuestionContent');
    
    let html = `
        <div class="quiz-question">${currentQuizIndex + 1}. ${question.question}</div>
        <div class="quiz-options">
    `;
    
    question.options.forEach((option, index) => {
        const isSelected = quizAnswers[currentQuizIndex] === index;
        html += `
            <div class="quiz-option ${isSelected ? 'selected' : ''}" onclick="selectQuizOption(${index})">
                ${option}
            </div>
        `;
    });
    
    html += '</div>';
    questionContent.innerHTML = html;
    
    // Update navigation buttons
    document.getElementById('quizPrevBtn').disabled = currentQuizIndex === 0;
    document.getElementById('quizNextBtn').textContent = 
        currentQuizIndex === currentQuiz.questions.length - 1 ? 'Submit Quiz' : 'Next';
}

function selectQuizOption(optionIndex) {
    quizAnswers[currentQuizIndex] = optionIndex;
    displayQuestion();
}

function navigateQuiz(direction) {
    if (direction === 1 && currentQuizIndex === currentQuiz.questions.length - 1) {
        submitQuiz();
        return;
    }
    
    currentQuizIndex += direction;
    if (currentQuizIndex < 0) currentQuizIndex = 0;
    if (currentQuizIndex >= currentQuiz.questions.length) currentQuizIndex = currentQuiz.questions.length - 1;
    
    updateQuizProgress();
    displayQuestion();
}

function submitQuiz() {
    // Check if all questions are answered
    if (quizAnswers.includes(null)) {
        if (!confirm('You haven\'t answered all questions. Submit anyway?')) return;
    }
    
    showLoading('Submitting quiz...');
    
    makeApiRequest('/submit-quiz', {
        method: 'POST',
        body: {
            quiz_id: currentQuiz.id,
            answers: quizAnswers
        }
    })
    .then(data => {
        hideLoading();
        displayQuizResults(data);
    })
    .catch(error => {
        hideLoading();
        console.error('Quiz submission error:', error);
        showNotification('Failed to submit quiz. Please try again.', 'error');
    });
}

function displayQuizResults(results) {
    const percentage = results.score.toFixed(0);
    const passed = results.score >= 70;
    
    let html = `
        <div style="text-align: center; padding: 30px;">
            <div style="font-size: 72px; margin-bottom: 20px;">
                ${passed ? '🎉' : '📚'}
            </div>
            <h2 style="margin-bottom: 10px;">Quiz Complete!</h2>
            <div style="font-size: 48px; font-weight: bold; background: var(--gradient); -webkit-background-clip: text; -webkit-text-fill-color: transparent; margin-bottom: 20px;">
                ${percentage}%
            </div>
            <p style="font-size: 18px; color: var(--gray); margin-bottom: 30px;">
                You got ${results.correct} out of ${results.total} questions correct
            </p>
        </div>
        
        <div style="margin-top: 30px;">
            <h3 style="margin-bottom: 20px;">Question Review</h3>
    `;
    
    results.results.forEach((result, index) => {
        const isCorrect = result.is_correct;
        html += `
            <div style="padding: 20px; margin-bottom: 15px; border-radius: 12px; background: ${isCorrect ? '#f0fdf4' : '#fef2f2'}; border: 2px solid ${isCorrect ? 'var(--secondary)' : 'var(--danger)'};">
                <div style="font-weight: 600; margin-bottom: 10px;">
                    ${index + 1}. ${result.question}
                </div>
                <div style="margin-bottom: 10px;">
                    <strong>Your answer:</strong> ${result.your_answer !== null ? result.question.split('\n')[0] : 'Not answered'}
                </div>
                <div style="margin-bottom: 10px;">
                    <strong>Correct answer:</strong> ${currentQuiz.questions[index].options[result.correct_answer]}
                </div>
                <div style="color: var(--gray); font-size: 14px;">
                    <strong>Explanation:</strong> ${result.explanation}
                </div>
            </div>
        `;
    });
    
    html += `
        </div>
        <div style="text-align: center; margin-top: 30px;">
            <button class="module-button" onclick="resetQuiz()">Back to Quizzes</button>
        </div>
    `;
    
    document.getElementById('quizQuestionContent').innerHTML = html;
    document.querySelector('.quiz-navigation').style.display = 'none';
    
    // Reload dashboard to update stats
    loadDashboardData();
}

function resetQuiz() {
    currentQuiz = null;
    currentQuizIndex = 0;
    quizAnswers = [];
    document.getElementById('quizContainer').style.display = 'none';
    document.getElementById('quizGenerator').style.display = 'block';
    document.querySelector('.quiz-navigation').style.display = 'flex';
    loadSavedQuizzes();
}

// ==================== INTERVIEW ====================

function startInterview() {
    // Open the interview practice page
    window.open('interview-practice.html', '_blank');
}

function stopInterview() {
    if (!currentInterviewId) {
        showNotification('No active interview session', 'error');
        return;
    }
    
    showLoading('Analyzing your performance...');
    
    // Simulate transcript (in real app, this would be from speech recognition)
    const transcript = `
        User: I have 5 years of experience in software development, specializing in full-stack web applications.
        I've worked with React, Node.js, and Python, and I'm passionate about creating user-friendly applications.
        
        Interviewer: What's your biggest strength?
        User: My biggest strength is problem-solving. I enjoy breaking down complex problems into manageable parts.
        
        Interviewer: Tell me about a challenging project.
        User: I recently led a team to rebuild our company's main platform, improving performance by 40%.
    `;
    
    makeApiRequest('/submit-interview', {
        method: 'POST',
        body: {
            interview_id: currentInterviewId,
            transcript: transcript,
            video_data: null
        }
    })
    .then(data => {
        hideLoading();
        displayInterviewFeedback(data);
        document.getElementById('startInterviewBtn').disabled = false;
        document.getElementById('stopInterviewBtn').disabled = true;
        currentInterviewId = null;
        loadInterviewHistory();
    })
    .catch(error => {
        hideLoading();
        console.error('Interview submission error:', error);
        showNotification('Failed to submit interview.', 'error');
    });
}

function displayInterviewFeedback(data) {
    document.getElementById('speechClarity').textContent = `${data.metrics.speech_clarity}%`;
    document.getElementById('eyeContact').textContent = `${data.metrics.eye_contact}%`;
    document.getElementById('confidence').textContent = `${data.metrics.confidence}%`;
    document.getElementById('expression').textContent = `${data.metrics.expression_variety}%`;
    
    const feedbackDiv = document.getElementById('detailedFeedback');
    feedbackDiv.style.display = 'block';
    document.getElementById('feedbackText').textContent = data.feedback;
    
    showNotification('Interview analysis complete!', 'success');
}

function loadInterviewHistory() {
    makeApiRequest('/interviews')
        .then(data => {
            displayInterviewHistory(data.interviews);
        })
        .catch(error => console.error('Error loading interview history:', error));
}

function displayInterviewHistory(interviews) {
    const container = document.getElementById('interviewHistory');
    if (!container) return;
    
    if (!interviews || interviews.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 40px; color: var(--gray);">
                <p>No interview sessions yet</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = interviews.map(interview => {
        const metrics = interview.metrics;
        const avgScore = metrics ? 
            Math.round((metrics.eye_contact + metrics.confidence + metrics.speech_clarity + metrics.expression_variety) / 4) : 0;
        
        return `
            <div class="activity-item">
                <div class="activity-icon" style="background: linear-gradient(135deg, var(--accent), #d97706);">
                    <i class="fas fa-video"></i>
                </div>
                <div class="activity-details">
                    <div class="activity-title">${interview.title}</div>
                    <div class="activity-time">
                        Completed: ${new Date(interview.created_at).toLocaleDateString()} | Average Score: ${avgScore}%
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// ==================== ANALYTICS ====================

function loadAnalytics() {
    makeApiRequest('/analytics')
        .then(data => {
            displayAnalyticsStats(data);
            displayRecentActivity(data.recent_activity);
        })
        .catch(error => console.error('Error loading analytics:', error));
}

function displayAnalyticsStats(analytics) {
    const statsContainer = document.getElementById('analyticsStats');
    if (!statsContainer) return;
    
    statsContainer.innerHTML = `
        <div class="card">
            <div class="card-header">
                <div class="card-title">Total Documents</div>
                <div class="card-icon bg-primary">
                    <i class="fas fa-book"></i>
                </div>
            </div>
            <div class="stat-value">${analytics.total_documents || 0}</div>
            <div class="stat-label">Study materials uploaded</div>
        </div>
        
        <div class="card">
            <div class="card-header">
                <div class="card-title">Quizzes Completed</div>
                <div class="card-icon bg-secondary">
                    <i class="fas fa-check-circle"></i>
                </div>
            </div>
            <div class="stat-value">${analytics.total_quizzes || 0}</div>
            <div class="stat-label">Average Score: ${analytics.average_score?.toFixed(0) || 0}%</div>
        </div>
        
        <div class="card">
            <div class="card-header">
                <div class="card-title">Study Hours</div>
                <div class="card-icon bg-accent">
                    <i class="fas fa-clock"></i>
                </div>
            </div>
            <div class="stat-value">${analytics.study_hours?.toFixed(1) || 0}</div>
            <div class="stat-label">Total time studying</div>
        </div>
        
        <div class="card">
            <div class="card-header">
                <div class="card-title">Mock Interviews</div>
                <div class="card-icon bg-danger">
                    <i class="fas fa-video"></i>
                </div>
            </div>
            <div class="stat-value">${analytics.total_interviews || 0}</div>
            <div class="stat-label">Practice sessions completed</div>
        </div>
    `;
}

// ==================== SETTINGS ====================

function loadSettings() {
    makeApiRequest('/profile')
        .then(data => {
            document.getElementById('settingsUsername').value = data.username;
            document.getElementById('settingsEmail').value = data.email;
        })
        .catch(error => console.error('Error loading settings:', error));
}

function saveSettings() {
    const email = document.getElementById('settingsEmail').value;
    const password = document.getElementById('settingsPassword').value;
    
    const updateData = { email };
    if (password) updateData.password = password;
    
    showLoading('Saving settings...');
    
    makeApiRequest('/profile', {
        method: 'PUT',
        body: updateData
    })
    .then(data => {
        hideLoading();
        showNotification('Settings updated successfully!', 'success');
        document.getElementById('settingsPassword').value = '';
        
        // Update current user
        if (currentUser) {
            currentUser.email = email;
            localStorage.setItem('studygenie_user', JSON.stringify(currentUser));
        }
    })
    .catch(error => {
        hideLoading();
        console.error('Settings update error:', error);
        showNotification('Failed to update settings.', 'error');
    });
}

// ==================== SEARCH ====================

function handleSearch(e) {
    const searchTerm = e.target.value.toLowerCase();
    if (!searchTerm) {
        loadDocuments();
        return;
    }
    
    makeApiRequest(`/documents?search=${encodeURIComponent(searchTerm)}`)
        .then(data => {
            displayDocuments(data.documents);
        })
        .catch(error => console.error('Search error:', error));
}

// ==================== UI HELPERS ====================

function showLoading(message = 'Loading...') {
    const overlay = document.getElementById('loadingOverlay');
    const text = document.getElementById('loadingText');
    if (overlay && text) {
        text.textContent = message;
        overlay.style.display = 'flex';
    }
}

function hideLoading() {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) {
        overlay.style.display = 'none';
    }
}

function showNotification(message, type = 'info') {
    const colors = {
        success: 'var(--secondary)',
        error: 'var(--danger)',
        info: 'var(--primary)',
        warning: 'var(--accent)'
    };
    
    const icons = {
        success: 'check-circle',
        error: 'exclamation-circle',
        info: 'info-circle',
        warning: 'exclamation-triangle'
    };
    
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: white;
        color: ${colors[type]};
        padding: 15px 20px;
        border-radius: 12px;
        box-shadow: 0 10px 30px rgba(0,0,0,0.2);
        display: flex;
        align-items: center;
        gap: 10px;
        z-index: 10001;
        animation: slideIn 0.3s ease;
        max-width: 400px;
    `;
    
    notification.innerHTML = `
        <i class="fas fa-${icons[type]}" style="font-size: 20px;"></i>
        <span style="flex: 1; color: var(--dark);">${message}</span>
        <i class="fas fa-times" onclick="this.parentElement.remove()" style="cursor: pointer; color: var(--gray);"></i>
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 5000);
}

// Add animations
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(400px);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(400px);
            opacity: 0;
        }
    }
    
    .typing {
        display: flex;
        gap: 5px;
        padding: 15px;
    }
    
    .typing i {
        animation: bounce 1.4s infinite;
        font-size: 8px;
    }
    
    .typing i:nth-child(2) {
        animation-delay: 0.2s;
    }
    
    .typing i:nth-child(3) {
        animation-delay: 0.4s;
    }
    
    @keyframes bounce {
        0%, 60%, 100% {
            transform: translateY(0);
        }
        30% {
            transform: translateY(-10px);
        }
    }
`;
document.head.appendChild(style);