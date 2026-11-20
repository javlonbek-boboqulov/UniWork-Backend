# UniWork – Full-Stack Job Platform

UniWork is a full-stack job platform designed to connect students with companies. It helps students discover job opportunities, apply for tasks, and develop their professional careers.

## 🚀 Technologies

### Backend
- Python
- FastAPI
- SQLAlchemy
- MySQL
- Pydantic
- JWT Authentication

### Frontend
- React
- TypeScript
- Vite
- CSS

## ✨ Features

- User registration and authentication
- Student and company roles
- Job and task management
- Application management
- User profile management
- Secure password hashing
- RESTful API

## 📁 Project Structure

```text
UniWork_Backend/
├── app/
│   ├── api/
│   │   └── routes/
│   ├── core/
│   ├── db/
│   ├── models/
│   ├── schemas/
│   ├── services/
│   └── main.py
├── frontend/
├── migrations/
├── scripts/
├── tests/
├── requirements.txt
├── .env.example
├── .gitignore
└── README.md
```

## ⚙️ Installation

### 1. Clone the repository

```bash
git clone https://github.com/javlonbek-boboqulov/UniWork-Backend.git
cd UniWork-Backend
```

### 2. Create virtual environment

```bash
python -m venv .venv
```

### 3. Activate environment

Windows:

```powershell
.venv\Scripts\Activate.ps1
```

### 4. Install dependencies

```bash
pip install -r requirements.txt
```

### 5. Configure environment

Create your `.env` file using `.env.example` and configure your database credentials.

### 6. Run the backend

```bash
uvicorn app.main:app --reload
```

## 📖 API Documentation

After starting the backend, open:

- Swagger UI: http://127.0.0.1:8000/docs
- ReDoc: http://127.0.0.1:8000/redoc

## 🧪 Testing

```bash
python -m pytest -q
```

## 🔐 Security

- Password hashing
- Environment-based configuration
- Role-based access control

## 👨‍💻 Author

**Javlonbek Boboqulov**

GitHub: https://github.com/javlonbek-boboqulov

---

*UniWork – Connecting Students with Opportunities.*
