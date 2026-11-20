import { useEffect, useState } from "react";
import { Wallet, Clock, CheckCircle, TrendingUp } from "lucide-react";

const API_URL = "http://127.0.0.1:8000/api/v1";

function Earnings() {
  const [applications, setApplications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchApplications = async () => {
      try {
        const token = localStorage.getItem("uniwork_token");

        const response = await fetch(`${API_URL}/applications/mine`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok) {
          throw new Error("Ma'lumotlarni yuklab bo'lmadi");
        }

        const data = await response.json();
        setApplications(data);
      } catch (error) {
        console.error("Earnings error:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchApplications();
  }, []);

  const acceptedApplications = applications.filter(
    (app) => app.status === "accepted"
  );

  return (
    <div className="earnings-page">
      <div className="page-heading">
        <div>
          <span className="section-label">MOLIYAVIY HOLAT</span>
          <h1>Daromadlarim</h1>
          <p>Loyihalaringiz va moliyaviy natijalaringiz.</p>
        </div>
      </div>

      <div className="earnings-stats">
        <div className="earning-card">
          <div className="earning-icon purple">
            <Wallet size={22} />
          </div>
          <span>Jami daromad</span>
          <h2>$0.00</h2>
          <small>Hozircha tasdiqlangan to‘lov yo‘q</small>
        </div>

        <div className="earning-card">
          <div className="earning-icon blue">
            <Clock size={22} />
          </div>
          <span>Kutilayotgan to‘lovlar</span>
          <h2>$0.00</h2>
          <small>To‘lov tasdiqlanishini kutmoqda</small>
        </div>

        <div className="earning-card">
          <div className="earning-icon green">
            <CheckCircle size={22} />
          </div>
          <span>Qabul qilingan arizalar</span>
          <h2>{acceptedApplications.length}</h2>
          <small>Company tomonidan qabul qilingan</small>
        </div>

        <div className="earning-card">
          <div className="earning-icon pink">
            <TrendingUp size={22} />
          </div>
          <span>Jami arizalar</span>
          <h2>{applications.length}</h2>
          <small>Yuborilgan barcha arizalar</small>
        </div>
      </div>

      <div className="earnings-history">
        <div className="earnings-history-heading">
          <div>
            <h2>To‘lovlar tarixi</h2>
            <p>Barcha moliyaviy operatsiyalaringiz.</p>
          </div>
        </div>

        {loading ? (
          <div className="earnings-empty">Ma'lumotlar yuklanmoqda...</div>
        ) : (
          <div className="earnings-empty">
            <div className="empty-wallet">
              <Wallet size={30} />
            </div>

            <h3>Hozircha to‘lovlar mavjud emas</h3>

            <p>
              Topshiriqlarda qatnashing, arizalaringiz qabul qilinsin va
              to‘lovlar tasdiqlangandan so‘ng bu yerda ko‘rinadi.
            </p>
          </div>
        )}
      </div>

      <div className="earnings-note">
        <CheckCircle size={18} />
        <div>
          <strong>Moliyaviy ma'lumotlar haqida</strong>
          <p>
            Daromad faqat haqiqiy to‘lov tasdiqlangandan keyin hisoblanadi.
            Qabul qilingan ariza hali daromad hisoblanmaydi.
          </p>
        </div>
      </div>
    </div>
  );
}

export default Earnings;