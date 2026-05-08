import React, { useState, useRef, useEffect } from "react";
import axios from "axios";
import { Container, Row, Col, Form, Button, Alert, Spinner, Card, Tabs, Tab, ButtonGroup } from "react-bootstrap";
import ReactMarkdown from "react-markdown";
import "bootstrap/dist/css/bootstrap.min.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:3000";

function parseUrlList(value) {
  return value.split("\n").map(url => url.trim()).filter(Boolean);
}

function findInvalidUrls(urlList) {
  return urlList.filter(url => {
    try {
      const parsed = new URL(url);
      return !["http:", "https:"].includes(parsed.protocol) || parsed.pathname.toLowerCase().endsWith(".pdf");
    } catch {
      return true;
    }
  });
}

function getErrorMessage(err, fallback) {
  const apiError = err.response?.data?.error;
  const invalidUrls = err.response?.data?.invalidUrls;

  if (apiError && Array.isArray(invalidUrls) && invalidUrls.length > 0) {
    return `${apiError} Invalid: ${invalidUrls.join(", ")}`;
  }

  return apiError || fallback;
}

const customStyles = `
  .action-card {
    transition: transform 0.2s;
    border: 2px solid transparent;
  }
  .action-card:hover {
    transform: translateY(-5px);
  }
  .action-impact:hover { border-color: #198754; }
  .action-solutions:hover { border-color: #0d6efd; }
  
  .report-box {
    background: white;
    border-radius: 12px;
    padding: 40px;
    box-shadow: 0 10px 30px rgba(0,0,0,0.05);
    line-height: 1.8;
  }

  /* Refined Markdown Heading Sizes */
  .report-content h1 { font-size: 1.4rem; font-weight: 700; margin-top: 1.5rem; margin-bottom: 1rem; color: #212529; border-bottom: 1px solid #eee; padding-bottom: 5px; }
  .report-content h2 { font-size: 1.25rem; font-weight: 700; margin-top: 1.25rem; margin-bottom: 0.75rem; color: #343a40; }
  .report-content h3 { font-size: 1.1rem; font-weight: 700; margin-top: 1rem; margin-bottom: 0.5rem; color: #495057; }
  .report-content p, .report-content li { font-size: 1.05rem; color: #212529; }
  .report-content ul, .report-content ol { margin-bottom: 1.5rem; }

  .copy-btn-group .btn {
    font-size: 0.8rem;
    font-weight: 600;
    padding: 4px 12px;
  }

  /* Improved Result Tabs Styling */
  .custom-result-tabs {
    border-bottom: 2px solid #e9ecef;
  }
  .custom-result-tabs .nav-link {
    color: #6c757d !important; /* Muted gray for inactive */
    font-weight: 500;
    border: none;
    padding: 10px 25px;
    transition: all 0.2s;
  }
  .custom-result-tabs .nav-link:hover {
    color: #212529 !important;
    background: #f8f9fa;
  }
  .custom-result-tabs .nav-link.active {
    color: #212529 !important; /* Dark/Black for active */
    font-weight: 700;
    background: transparent !important;
    border-bottom: 3px solid #198754 !important; /* Green line for focus */
  }
`;

function App() {
  const [urls, setUrls] = useState(`https://www.microsoft.com/en-us/corporate-responsibility/sustainability
https://planetarycomputer.microsoft.com/
https://sustainability.aboutamazon.com/products-services/aws-cloud
https://sustainability.google/`);
  const [summaryImpact, setSummaryImpact] = useState("");
  const [summarySolutions, setSummarySolutions] = useState("");
  const [loading, setLoading] = useState(null);
  const [error, setError] = useState("");
  const [copiedType, setCopiedType] = useState(null);
  const [activeResultTab, setActiveResultTab] = useState("");

  const resultsRef = useRef(null);

  useEffect(() => {
    if (activeResultTab && resultsRef.current) {
      resultsRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [activeResultTab, summaryImpact, summarySolutions]);

  const handleGenerate = async (type) => {
    setError("");
    setLoading(type);

    const urlList = parseUrlList(urls);
    if (urlList.length === 0) {
      setError("Please enter at least one article URL.");
      setLoading(null);
      return;
    }

    const invalidUrls = findInvalidUrls(urlList);
    if (invalidUrls.length > 0) {
      setError(`Please use complete http or https HTML page URLs. Invalid: ${invalidUrls.join(", ")}`);
      setLoading(null);
      return;
    }

    const prompt = type === "impact"
      ? "Provide a concise one-page summary of the impact of emerging technologies to the environment. DO NOT use excessive markdown symbols."
      : "Provide a concise one-page summary of the sustainable solutions provided by top software makers based on these articles. DO NOT use excessive markdown symbols.";

    try {
      const res = await axios.post(`${API_BASE_URL}/api/summarize`, {
        urls: urlList,
        prompt: prompt
      });
      if (type === "impact") {
        setSummaryImpact(res.data.response);
        setActiveResultTab("impact-result");
      } else {
        setSummarySolutions(res.data.response);
        setActiveResultTab("solutions-result");
      }
    } catch (err) {
      setError(getErrorMessage(err, "An error occurred. Please check your links and backend server."));
    } finally {
      setLoading(null);
    }
  };

  const handleDiscover = async () => {
    setError("");
    setLoading("discover");
    const currentYear = new Date().getFullYear();
    const lastYear = currentYear - 1;
    const labTopic = `
      The impact of emerging software technologies on the environment
      and various sustainable solutions provided by top software makers/providers
      (Microsoft, Amazon, Google, Meta, etc.)
      with a focus on recent ${lastYear}-${currentYear} reports.
      `;
    try {
      const res = await axios.post(`${API_BASE_URL}/api/discover`, { topic: labTopic });
      const newLinks = res.data.links.join("\n");
      setUrls(newLinks);
    } catch (err) {
      setError(getErrorMessage(err, "AI failed to find recent articles. Please try again."));
    } finally {
      setLoading(null);
    }
  };

  const copyToClipboard = (text, type, mode) => {
    let contentToCopy = text;
    if (mode === "clean") {
      contentToCopy = text
        .replace(/^#+\s+/gm, '')
        .replace(/\*\*(.*?)\*\*/g, '$1')
        .replace(/\*(.*?)\*/g, '$1')
        .replace(/^\s*[*+-]\s+/gm, '- ')
        .trim();
      navigator.clipboard.writeText(contentToCopy);
    } else {
      navigator.clipboard.writeText(text);
    }
    setCopiedType(`${type}-${mode}`);
    setTimeout(() => setCopiedType(null), 2000);
  };

  return (
    <Container className="py-4 bg-light min-vh-100">
      <style>{customStyles}</style>

      <Row className="justify-content-center">
        <Col lg={10}>
          {/* Header - Compact Height */}
          <div className="text-center mb-4 bg-white py-3 px-4 rounded-4 shadow-sm border border-success border-opacity-25">
            <h1 className="h4 fw-bold text-success mb-1">Gemini-Powered Summarizer</h1>
            <p className="text-secondary small mb-0" style={{ maxWidth: "90%", margin: "0 auto" }}>
              Study and discuss the impact of emerging software technologies on the environment and explore various sustainable solutions provided by top software makers/providers (Microsoft, Amazon, Google, Meta, etc.)
            </p>
          </div>

          {/* Source Input */}
          <Card className="shadow-sm border-0 rounded-4 mb-4">
            <Card.Body className="p-4 py-3">
              <Form.Group>
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <Form.Label className="small fw-bold text-dark mb-0">
                    <i className="bi bi-link-45deg me-2 text-success"></i>
                    Source Article Links
                  </Form.Label>
                  <div className="d-flex gap-2">
                    <Button
                      variant="outline-primary"
                      size="sm"
                      className="py-0 px-2 small fw-bold"
                      onClick={handleDiscover}
                      disabled={loading === 'discover'}
                    >
                      {loading === 'discover' ? <Spinner animation="border" size="sm" /> : "Find the Most Recent Articles"}
                    </Button>
                    <Button
                      variant="outline-danger"
                      size="sm"
                      className="py-0 px-2 small fw-bold"
                      onClick={() => setUrls("")}
                    >
                      Clear All
                    </Button>
                  </div>
                </div>
                <Form.Control
                  as="textarea"
                  rows={6}
                  value={urls}
                  onChange={(e) => setUrls(e.target.value)}
                  placeholder='Paste links manually or click "Find the Most Recent Articles" above...'
                  className="border-2 shadow-sm rounded-3 font-monospace small"
                />
                <Form.Text className="text-muted x-small mt-1 d-block">
                  Gemini prioritizes official reports from Microsoft, Google, Amazon, and Meta, etc.
                </Form.Text>
              </Form.Group>
            </Card.Body>
          </Card>

          {/* Action Buttons */}
          <Row className="mb-4 g-3">
            <Col md={6}>
              <Card className="shadow-sm border-0 rounded-4 action-card action-impact text-center p-2">
                <Card.Body>
                  <h3 className="small fw-bold mb-3 text-success">I. Impact of Emerging Technologies to the environment</h3>
                  <Button
                    variant="success"
                    size="sm"
                    className="w-100 fw-bold"
                    onClick={() => handleGenerate("impact")}
                    disabled={loading !== null}
                  >
                    {loading === "impact" ? <Spinner animation="border" size="sm" /> : "Generate Impact Summary"}
                  </Button>
                </Card.Body>
              </Card>
            </Col>
            <Col md={6}>
              <Card className="shadow-sm border-0 rounded-4 action-card action-solutions text-center p-2">
                <Card.Body>
                  <h3 className="small fw-bold mb-3 text-primary">II. Sustainable solutions provided by top Software makers</h3>
                  <Button
                    variant="primary"
                    size="sm"
                    className="w-100 fw-bold"
                    onClick={() => handleGenerate("solutions")}
                    disabled={loading !== null}
                  >
                    {loading === "solutions" ? <Spinner animation="border" size="sm" /> : "Generate Solutions Summary"}
                  </Button>
                </Card.Body>
              </Card>
            </Col>
          </Row>

          {error && <Alert variant="danger" className="py-2 small shadow-sm">{error}</Alert>}

          {/* Results Area */}
          {(summaryImpact || summarySolutions) && (
            <div className="mt-4" ref={resultsRef}>
              <Tabs
                activeKey={activeResultTab}
                onSelect={(k) => setActiveResultTab(k)}
                className="mb-0 custom-result-tabs border-0"
              >
                {summaryImpact && (
                  <Tab eventKey="impact-result" title="Result: Part I">
                    <div className="report-box border-top-0 rounded-top-0 border-2 border-success border-opacity-25 shadow border">
                      <div className="d-flex justify-content-between align-items-center mb-4 border-bottom pb-3">
                        <h4 className="h5 fw-bold mb-0 text-success">I. Impact of Emerging Technologies to the environment</h4>
                        <ButtonGroup className="copy-btn-group">
                          <Button variant="outline-success" size="sm" onClick={() => copyToClipboard(summaryImpact, "impact", "clean")}>
                            {copiedType === "impact-clean" ? "Copied!" : "Copy Plain Text"}
                          </Button>
                          <Button variant="outline-secondary" size="sm" onClick={() => copyToClipboard(summaryImpact, "impact", "raw")}>
                            {copiedType === "impact-raw" ? "Copied!" : "Copy Markdown"}
                          </Button>
                        </ButtonGroup>
                      </div>
                      <div className="report-content">
                        <ReactMarkdown>{summaryImpact}</ReactMarkdown>
                      </div>
                    </div>
                  </Tab>
                )}
                {summarySolutions && (
                  <Tab eventKey="solutions-result" title="Result: Part II">
                    <div className="report-box border-top-0 rounded-top-0 border-2 border-primary border-opacity-25 shadow border">
                      <div className="d-flex justify-content-between align-items-center mb-4 border-bottom pb-3">
                        <h4 className="h5 fw-bold mb-0 text-primary">II. Sustainable solutions provided by top Software makers</h4>
                        <ButtonGroup className="copy-btn-group">
                          <Button variant="outline-primary" size="sm" onClick={() => copyToClipboard(summarySolutions, "solutions", "clean")}>
                            {copiedType === "solutions-clean" ? "Copied!" : "Copy Plain Text"}
                          </Button>
                          <Button variant="outline-secondary" size="sm" onClick={() => copyToClipboard(summarySolutions, "solutions", "raw")}>
                            {copiedType === "solutions-raw" ? "Copied!" : "Copy Markdown"}
                          </Button>
                        </ButtonGroup>
                      </div>
                      <div className="report-content">
                        <ReactMarkdown>{summarySolutions}</ReactMarkdown>
                      </div>
                    </div>
                  </Tab>
                )}
              </Tabs>
            </div>
          )}
        </Col>
      </Row>
    </Container>
  );
}

export default App;
